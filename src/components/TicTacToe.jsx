import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import socket from './Socket';

const TicTacToe = () => {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [player, setPlayer] = useState(null);
  const [message, setMessage] = useState('Waiting for another player...');
  const [currentTurn, setCurrentTurn] = useState('X');
  const [gameStarted, setGameStarted] = useState(false);
  const [connected, setConnected] = useState(false);
  const [isLocalGame, setIsLocalGame] = useState(false);
  const [winner, setWinner] = useState(null);
  const [isDraw, setIsDraw] = useState(false);
  const [playersInRoom, setPlayersInRoom] = useState(0);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const { roomId } = useParams();

  // Game logic functions
  const checkWinner = (board) => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
      [0, 4, 8], [2, 4, 6] // diagonals
    ];
    
    for (let i = 0; i < lines.length; i++) {
      const [a, b, c] = lines[i];
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return board[a];
      }
    }
    return null;
  };

  const isBoardFull = (board) => {
    return board.every(cell => cell !== null);
  };

  const resetGame = () => {
    // Set a play-again flag that will be picked up by other tabs
    localStorage.setItem(`playAgain_${roomId}`, Date.now().toString());
    
    // Clear game data but keep player assignments
    localStorage.removeItem(`game_${roomId}`);
    
    // Reset game state
    setBoard(Array(9).fill(null));
    setCurrentTurn('X');
    setWinner(null);
    setIsDraw(false);
    setMessage('New game started!');
    
    // Re-establish turn based on player
    const myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
    setIsMyTurn(myPlayer === 'X'); // X starts first
    
    // Save the new game state
    saveGameState({
      board: Array(9).fill(null),
      currentTurn: 'X',
      gameStarted: true,
      winner: null,
      isDraw: false
    });
  };

  const clearAllAndRestart = () => {
    // Set a restart flag that will be picked up by other tabs
    localStorage.setItem(`restart_${roomId}`, Date.now().toString());
    
    // Clear all game data
    localStorage.removeItem(`game_${roomId}`);
    localStorage.removeItem(`players_${roomId}`);
    sessionStorage.removeItem(`myPlayer_${roomId}`);
    
    // Reset all state
    setBoard(Array(9).fill(null));
    setPlayer(null);
    setCurrentTurn('X');
    setGameStarted(false);
    setIsMyTurn(false);
    setWinner(null);
    setIsDraw(false);
    setIsLocalGame(false);
    setMessage('Game restarted. Starting new game...');
    
    // Force re-initialization
    setTimeout(() => {
      if (socket.connected) {
        // Re-run the initialization logic
        const myPlayer = 'X'; // First to restart becomes X
        sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
        localStorage.setItem(`players_${roomId}`, JSON.stringify([myPlayer]));
        
        setPlayer(myPlayer);
        setGameStarted(true);
        setIsLocalGame(false);
        setIsMyTurn(true); // X starts first
        setCurrentTurn('X');
        setMessage('You are Player X. Your turn!');
        
        saveGameState({
          board: Array(9).fill(null),
          currentTurn: 'X',
          gameStarted: true,
          winner: null,
          isDraw: false
        });
      }
    }, 500);
  };

  // Save game state to localStorage for cross-tab sync
  const saveGameState = (gameState) => {
    localStorage.setItem(`game_${roomId}`, JSON.stringify(gameState));
  };

  // Load game state from localStorage
  const loadGameState = () => {
    const saved = localStorage.getItem(`game_${roomId}`);
    return saved ? JSON.parse(saved) : null;
  };

  // Listen for localStorage changes (cross-tab communication)
  useEffect(() => {
    const handleStorageChange = (e) => {
      console.log('Storage event detected:', e.key, e.newValue);
      
      // Handle players list changes (when second player joins)
      if (e.key === `players_${roomId}` && e.newValue) {
        const players = JSON.parse(e.newValue);
        console.log('Players list updated:', players);
        
        if (players.length === 2) {
          console.log('Second player joined! Enabling game for first player');
          const myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
          
          // Re-enable the game for the first player
          if (myPlayer === 'X') {
            setIsMyTurn(true);
            setMessage('Second player joined! You are Player X. Your turn!');
          } else if (myPlayer === 'O') {
            setIsMyTurn(false);
            setMessage('You are Player O. Waiting for Player X...');
          }
        }
        return;
      }
      
      // Handle restart events
      if (e.key === `restart_${roomId}` && e.newValue) {
        console.log('Restart detected from other tab');
        
        // Clear this tab's session data
        sessionStorage.removeItem(`myPlayer_${roomId}`);
        
        // Reset all state
        setBoard(Array(9).fill(null));
        setPlayer(null);
        setCurrentTurn('X');
        setGameStarted(false);
        setIsMyTurn(false);
        setWinner(null);
        setIsDraw(false);
        setIsLocalGame(false);
        setMessage('Game restarted by other player...');
        
        // Clean up the restart flag
        localStorage.removeItem(`restart_${roomId}`);
        
        // Re-initialize this tab as the second player (O)
        setTimeout(() => {
          const existingPlayers = JSON.parse(localStorage.getItem(`players_${roomId}`) || '[]');
          
          if (existingPlayers.length === 1) {
            // This tab becomes the second player
            const myPlayer = existingPlayers[0] === 'X' ? 'O' : 'X';
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            
            const updatedPlayers = [...existingPlayers, myPlayer];
            localStorage.setItem(`players_${roomId}`, JSON.stringify(updatedPlayers));
            
            setPlayer(myPlayer);
            setGameStarted(true);
            setIsLocalGame(false);
            setIsMyTurn(myPlayer === 'X'); // X starts first
            setCurrentTurn('X');
            setMessage(myPlayer === 'X' ? 'You are Player X. Your turn!' : 'You are Player O. Waiting for Player X...');
          }
        }, 600);
        
        return; // Don't process other storage events when restarting
      }
      
      // Handle play again events (new game with same players)
      if (e.key === `playAgain_${roomId}` && e.newValue) {
        console.log('Play again detected from other tab');
        
        // Reset game state but keep player assignments
        setBoard(Array(9).fill(null));
        setCurrentTurn('X');
        setWinner(null);
        setIsDraw(false);
        setMessage('New game started by other player!');
        
        // Re-establish turn based on this tab's player
        const myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
        setIsMyTurn(myPlayer === 'X'); // X starts first
        
        // Clean up the play again flag
        localStorage.removeItem(`playAgain_${roomId}`);
        
        return; // Don't process other storage events when playing again
      }
      
      // Handle regular game state updates
      if (e.key === `game_${roomId}` && e.newValue) {
        const gameState = JSON.parse(e.newValue);
        console.log('Received game state from other tab:', gameState);
        
        setBoard(gameState.board);
        setCurrentTurn(gameState.currentTurn);
        setGameStarted(gameState.gameStarted);
        
        // Enable turn for the correct player ONLY if there are 2 players
        const myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
        const currentPlayers = JSON.parse(localStorage.getItem(`players_${roomId}`) || '[]');
        const hasTwoPlayers = currentPlayers.length >= 2;
        
        console.log(`STORAGE SYNC DEBUG: myPlayer=${myPlayer}, currentPlayers=${JSON.stringify(currentPlayers)}, hasTwoPlayers=${hasTwoPlayers}`);
        
        const shouldBeMyTurn = hasTwoPlayers && gameState.currentTurn === myPlayer && !gameState.winner && !gameState.isDraw;
        console.log(`STORAGE SYNC: gameState.currentTurn=${gameState.currentTurn}, myPlayer=${myPlayer}, hasTwoPlayers=${hasTwoPlayers}, shouldBeMyTurn=${shouldBeMyTurn}`);
        setIsMyTurn(shouldBeMyTurn);
        
        if (gameState.winner) {
          setWinner(gameState.winner);
          setMessage(`Player ${gameState.winner} wins! 🎉`);
          setIsMyTurn(false);
        } else if (gameState.isDraw) {
          setIsDraw(true);
          setMessage("It's a draw! 🤝");
          setIsMyTurn(false);
        } else {
          if (hasTwoPlayers) {
            if (shouldBeMyTurn) {
              setMessage(`Your turn! You are Player ${myPlayer}.`);
            } else {
              setMessage(`Waiting for Player ${gameState.currentTurn} to move...`);
            }
          } else {
            setMessage('Waiting for second player to join...');
          }
        }
        
        console.log('Updated turn state:', { 
          currentTurn: gameState.currentTurn, 
          player, 
          shouldBeMyTurn,
          isMyTurn: shouldBeMyTurn 
        });
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [roomId, player]);

  useEffect(() => {
    // Clean up any existing listeners before adding new ones
    socket.off('player');
    socket.off('update');
    socket.off('message');
    socket.off('turn');
    socket.off('gameStarted');
    socket.off('connect');
    socket.off('disconnect');

    // Add debugging to see what events we're receiving
    const logEvent = (eventName) => (data) => {
      console.log(`Received ${eventName}:`, data);
    };

    // Connection status listeners
    socket.on('connect', () => {
      console.log('Connected to server');
      setConnected(true);
      // Try different ways to join room in case the server expects different events
      console.log('Attempting to join room:', roomId);
      
      // Try emitting the room ID as the room name directly
      socket.emit('joinRoom', roomId);
      socket.emit('join', roomId);
      socket.emit('join-room', roomId);
      socket.emit('room', roomId);
      
      // Try with different data structures
      socket.emit('joinRoom', { room: roomId });
      socket.emit('join', { roomId: roomId });
      socket.emit('join-room', { id: roomId });
      
      // Try creating/joining a specific room
      socket.emit('createRoom', roomId);
      socket.emit('enterRoom', roomId);
      
      // Try Socket.IO native room methods
      if (socket.io && socket.io.engine) {
        console.log('Trying native socket methods for room:', roomId);
      }
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from server');
      setConnected(false);
      setMessage('Disconnected from server...');
    });

    // If already connected, join room immediately
    if (socket.connected) {
      console.log('Already connected, joining room:', roomId);
      setConnected(true);
      
      socket.emit('joinRoom', roomId);
      socket.emit('join', roomId);
      socket.emit('join-room', roomId);
      socket.emit('room', roomId);
      socket.emit('joinRoom', { room: roomId });
      socket.emit('join', { roomId: roomId });
      socket.emit('join-room', { id: roomId });
      socket.emit('createRoom', roomId);
      socket.emit('enterRoom', roomId);
    }

    socket.on('player', (playerSymbol) => {
      console.log('Received player assignment:', playerSymbol);
      setPlayer(playerSymbol);
      setGameStarted(true);
      setIsLocalGame(false); // This is a real multiplayer game
      setMessage(playerSymbol === 'X' ? 'You are Player X. It is your turn.' : 'You are Player O. Waiting for Player X to move.');
    });

    // Listen for alternative event names
    socket.on('playerAssignment', (playerSymbol) => {
      console.log('Received playerAssignment:', playerSymbol);
      setPlayer(playerSymbol);
      setGameStarted(true);
      setIsLocalGame(false);
      setMessage(playerSymbol === 'X' ? 'You are Player X. It is your turn.' : 'You are Player O. Waiting for Player X to move.');
    });

    socket.on('assigned', (playerSymbol) => {
      console.log('Received assigned:', playerSymbol);
      setPlayer(playerSymbol);
      setGameStarted(true);
      setIsLocalGame(false);
      setMessage(playerSymbol === 'X' ? 'You are Player X. It is your turn.' : 'You are Player O. Waiting for Player X to move.');
    });

    socket.on('update', (newBoard) => {
      console.log('Received board update:', newBoard);
      setBoard(newBoard);
      setGameStarted(true);
      setIsLocalGame(false); // Server is working, disable local mode
    });

    // Listen for alternative board update events
    socket.on('boardUpdate', (newBoard) => {
      console.log('Received boardUpdate:', newBoard);
      setBoard(newBoard);
      setGameStarted(true);
      setIsLocalGame(false);
    });

    socket.on('board', (newBoard) => {
      console.log('Received board:', newBoard);
      setBoard(newBoard);
      setGameStarted(true);
      setIsLocalGame(false);
    });

    socket.on('gameState', (gameData) => {
      console.log('Received gameState:', gameData);
      if (gameData.board) {
        setBoard(gameData.board);
        setGameStarted(true);
      }
      if (gameData.currentPlayer) {
        setCurrentTurn(gameData.currentPlayer);
      }
    });

    socket.on('message', (msg) => {
      console.log('Received message:', msg);
      setMessage(msg);
      // If we receive any message that isn't about waiting, assume game started
      if (!msg.toLowerCase().includes('waiting')) {
        setGameStarted(true);
      }
    });

    socket.on('turn', (turn) => {
      console.log('Received turn:', turn);
      setCurrentTurn(turn);
    });

    socket.on('currentPlayer', (turn) => {
      console.log('Received currentPlayer:', turn);
      setCurrentTurn(turn);
    });

    socket.on('gameStarted', () => {
      console.log('Game started event received');
      setGameStarted(true);
    });

    socket.on('start', () => {
      console.log('Start event received');
      setGameStarted(true);
    });

    // Listen for room-related events
    socket.on('roomJoined', (data) => {
      console.log('Received roomJoined:', data);
      setGameStarted(true);
    });

    socket.on('joined', (data) => {
      console.log('Received joined:', data);
      setGameStarted(true);
    });

    // Listen for any other events
    socket.onAny((eventName, ...args) => {
      console.log(`Received unknown event '${eventName}':`, args);
      
      // Try to detect multiplayer events
      if (eventName.toLowerCase().includes('player') || 
          eventName.toLowerCase().includes('join') || 
          eventName.toLowerCase().includes('room')) {
        console.log('Potential multiplayer event detected');
        setIsLocalGame(false);
        setGameStarted(true);
      }
    });

    // Fallback: if no proper events received after 3 seconds, allow gameplay anyway
    const fallbackTimer = setTimeout(() => {
      console.log('Fallback timer triggered - checking game state');
      if (!gameStarted && connected) {
        console.log('No game events received, enabling fallback mode');
        setGameStarted(true);
        setPlayer('X'); // Default to X player
        setMessage('Game enabled (fallback mode). You can click to play.');
      }
    }, 3000);

    // If connected, check localStorage first, then wait for server response
    if (socket.connected) {
      console.log('Socket connected, checking for existing game...');
      
      // Check if there's already a game state
      const existingGame = loadGameState();
      const existingPlayers = JSON.parse(localStorage.getItem(`players_${roomId}`) || '[]');
      
      // Use sessionStorage to track which player this specific tab is
      let myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
      
      if (existingGame && existingPlayers.length > 0) {
        console.log('Found existing game:', existingGame);
        console.log('Existing players:', existingPlayers);
        
        if (!myPlayer) {
          // This tab hasn't been assigned a player yet
          if (existingPlayers.length === 0) {
            // First player joins
            myPlayer = 'X';
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            
            // Initialize players list with first player
            localStorage.setItem(`players_${roomId}`, JSON.stringify(['X']));
            console.log('Assigned as first player:', myPlayer);
          } else if (existingPlayers.length === 1) {
            // Second player joins - assign opposite of existing player
            myPlayer = existingPlayers[0] === 'X' ? 'O' : 'X';
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            
            // Update the players list to include both players
            existingPlayers.push(myPlayer);
            localStorage.setItem(`players_${roomId}`, JSON.stringify(existingPlayers));
            console.log('Assigned as second player:', myPlayer);
            
            // Trigger game state update to notify first player that game can start
            setTimeout(() => {
              // Force update the existing game state to trigger storage event
              saveGameState({
                ...existingGame,
                gameStarted: true
              });
            }, 100);
          } else {
            // Room already has 2 players, assign based on what's available
            const hasX = existingPlayers.includes('X');
            const hasO = existingPlayers.includes('O');
            
            if (!hasO) {
              myPlayer = 'O';
            } else if (!hasX) {
              myPlayer = 'X';
            } else {
              // Both taken, assign O as default for additional tabs
              myPlayer = 'O';
            }
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            console.log('Assigned existing player:', myPlayer);
          }
        }
        
        setPlayer(myPlayer);
        
        // Only allow turns if there are 2 players
        const hasTwoPlayers = existingPlayers.length >= 2;
        const shouldBeMyTurn = hasTwoPlayers && existingGame.currentTurn === myPlayer;
        setIsMyTurn(shouldBeMyTurn);
        
        console.log(`PLAYER ASSIGNMENT: myPlayer=${myPlayer}, currentTurn=${existingGame.currentTurn}, hasTwoPlayers=${hasTwoPlayers}, isMyTurn=${shouldBeMyTurn}`);
        setMessage(hasTwoPlayers ? 
          (existingGame.currentTurn === myPlayer ? 
            `Your turn! You are Player ${myPlayer}.` : 
            `Waiting for Player ${existingGame.currentTurn} to move...`) :
          `Waiting for second player to join...`
        );
        
        setBoard(existingGame.board);
        setCurrentTurn(existingGame.currentTurn);
        setGameStarted(true);
        setIsLocalGame(false);
      } else {
        // New game - check if this tab already has a player assigned
        let myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
        const existingPlayers = JSON.parse(localStorage.getItem(`players_${roomId}`) || '[]');
        
        if (!myPlayer) {
          // First time in this room for this tab
          if (existingPlayers.length === 0) {
            // Very first player
            myPlayer = 'X';
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            localStorage.setItem(`players_${roomId}`, JSON.stringify([myPlayer]));
            console.log('Starting new game as first player:', myPlayer);
          } else if (existingPlayers.length === 1) {
            // Second player joining
            myPlayer = existingPlayers[0] === 'X' ? 'O' : 'X';
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            
            const updatedPlayers = [...existingPlayers, myPlayer];
            localStorage.setItem(`players_${roomId}`, JSON.stringify(updatedPlayers));
            console.log('Joining as second player:', myPlayer);
            
            // Trigger game state update to notify first player that game can start
            setTimeout(() => {
              const currentGameState = loadGameState();
              if (currentGameState) {
                // Force update the game state to trigger storage event
                saveGameState({
                  ...currentGameState,
                  gameStarted: true
                });
              }
            }, 100);
          } else {
            // Room already has 2 players
            myPlayer = existingPlayers.includes('O') ? 'X' : 'O';
            sessionStorage.setItem(`myPlayer_${roomId}`, myPlayer);
            console.log('Joining existing room as:', myPlayer);
          }
        }
        
        setPlayer(myPlayer);
        setGameStarted(true);
        setIsLocalGame(false);
        
        // Get updated player list after assignment
        const updatedPlayers = JSON.parse(localStorage.getItem(`players_${roomId}`) || '[]');
        const hasTwoPlayers = updatedPlayers.length >= 2;
        
        // Only allow turns if there are 2 players
        const shouldBeMyTurn = hasTwoPlayers && myPlayer === 'X'; // X starts first, but only if 2 players
        setIsMyTurn(shouldBeMyTurn);
        setCurrentTurn('X');
        
        console.log(`NEW GAME ASSIGNMENT: myPlayer=${myPlayer}, currentTurn=X, hasTwoPlayers=${hasTwoPlayers}, isMyTurn=${shouldBeMyTurn}`);
        setMessage(hasTwoPlayers ? 
          (myPlayer === 'X' ? 'You are Player X. Your turn!' : 'You are Player O. Waiting for Player X...') :
          'Waiting for second player to join...'
        );
        
        saveGameState({
          board: Array(9).fill(null),
          currentTurn: 'X',
          gameStarted: true,
          winner: null,
          isDraw: false
        });
      }
      
      // Still wait for potential server response
      setTimeout(() => {
        if (!gameStarted && !player) {
          console.log('No server response, enabling local game mode');
          setGameStarted(true);
          setIsLocalGame(true);
          setPlayer('X');
          setMessage('Local game mode. Player X starts.');
        }
      }, 2000);
    }

    // Listen for any other events that might be sent by the server
    const originalEmit = socket.emit;
    socket.emit = function(...args) {
      console.log('Emitting:', args[0], args.slice(1));
      return originalEmit.apply(this, args);
    };

    return () => {
      clearTimeout(fallbackTimer);
      socket.off('player');
      socket.off('playerAssignment');
      socket.off('assigned');
      socket.off('update');
      socket.off('boardUpdate');
      socket.off('board');
      socket.off('gameState');
      socket.off('message');
      socket.off('turn');
      socket.off('currentPlayer');
      socket.off('gameStarted');
      socket.off('start');
      socket.off('roomJoined');
      socket.off('joined');
      socket.off('connect');
      socket.off('disconnect');
      socket.offAny();
    };
  }, [roomId]);

  // Ensure player state stays in sync with sessionStorage
  useEffect(() => {
    const myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
    if (myPlayer && myPlayer !== player) {
      console.log(`Syncing player state: ${player} -> ${myPlayer}`);
      setPlayer(myPlayer);
    }
  }, [roomId, player]);

  const handleClick = (index) => {
    // Don't allow clicks if game is over or square is occupied
    if (board[index] !== null || winner || isDraw) {
      console.log('Click blocked - game over or square occupied');
      return;
    }

    if (!connected && !gameStarted) {
      console.log('Click blocked - not connected or game not started');
      return;
    }

    // STRICT turn enforcement - must be your assigned player's turn AND your turn flag
    const myPlayer = sessionStorage.getItem(`myPlayer_${roomId}`);
    const currentPlayers = JSON.parse(localStorage.getItem(`players_${roomId}`) || '[]');
    const hasTwoPlayers = currentPlayers.length >= 2;
    
    // Block clicks if there aren't 2 players yet
    if (!hasTwoPlayers) {
      console.log('Click blocked - waiting for second player');
      setMessage('Waiting for second player to join...');
      return;
    }
    
    if (!isMyTurn || currentTurn !== myPlayer) {
      console.log('Click blocked - not your turn', { isMyTurn, currentTurn, player, myPlayer });
      setMessage(`Wait for Player ${currentTurn === 'X' ? 'O' : 'X'} to make their move!`);
      return;
    }

    console.log('Processing click:', { index, currentTurn, player, myPlayer, isMyTurn });

    // Create new board with the move
    const newBoard = [...board];
    newBoard[index] = currentTurn;
    
    // Check for winner
    const gameWinner = checkWinner(newBoard);
    const boardFull = isBoardFull(newBoard);
    
    // Calculate next turn
    const nextTurn = currentTurn === 'X' ? 'O' : 'X';
    
    // Update local state immediately
    setBoard(newBoard);
    setIsMyTurn(false); // IMMEDIATELY disable clicking for this tab
    
    if (gameWinner) {
      setWinner(gameWinner);
      setMessage(`Player ${gameWinner} wins! 🎉`);
      console.log(`Game won by ${gameWinner}`);
    } else if (boardFull) {
      setIsDraw(true);
      setMessage("It's a draw! 🤝");
      console.log('Game ended in draw');
    } else {
      // Continue game - switch turns
      setCurrentTurn(nextTurn);
      setMessage(`Waiting for Player ${nextTurn} to make their move...`);
    }

    // Save game state for cross-tab sync
    const gameState = {
      board: newBoard,
      currentTurn: gameWinner || boardFull ? currentTurn : nextTurn,
      gameStarted: true,
      winner: gameWinner,
      isDraw: boardFull && !gameWinner
    };
    
    saveGameState(gameState);

    // Send move to server
    console.log('Sending move to server');
    socket.emit('move', { index, roomId, player: currentTurn });
    socket.emit('makeMove', { index, roomId, player: currentTurn });
    socket.emit('playerMove', { index, roomId, player: currentTurn });
    socket.emit('play', { index, roomId, player: currentTurn });
  };

  const renderSquare = (index) => {
    const isSquareEmpty = board[index] === null;
    const gameOver = winner || isDraw;
    // STRICT: can only click if it's your turn AND it's your player's turn AND game not over
    const canClick = isSquareEmpty && 
                     connected && 
                     gameStarted && 
                     !gameOver && 
                     isMyTurn && 
                     currentTurn === player;
    
    // Debug logging
    console.log('Square render debug:', {
      index,
      isSquareEmpty,
      connected,
      gameStarted,
      gameOver,
      isMyTurn,
      currentTurn,
      player,
      canClick
    });
    
    return (
      <button 
        key={index}
        className={`w-24 h-24 border border-gray-400 text-5xl font-bold flex justify-center items-center text-gray-800 focus:outline-none transition-colors ${
          canClick 
            ? 'bg-white hover:bg-gray-100 cursor-pointer border-green-400' 
            : 'bg-gray-200 cursor-not-allowed'
        } ${gameOver ? 'opacity-75' : ''} ${
          !isMyTurn && !gameOver ? 'opacity-50' : ''
        }`}
        onClick={() => handleClick(index)}
        disabled={!canClick}
        title={
          gameOver ? 'Game Over' :
          !isMyTurn ? `Wait for Player ${currentTurn} to move` :
          currentTurn !== player ? 'Not your player symbol' :
          !isSquareEmpty ? 'Square occupied' :
          'Click to play'
        }
      >
        {board[index]}
      </button>
    );
  };

  return (
    <div className="flex justify-center items-center h-screen bg-gray-800 text-white font-sans">
      <div className="flex flex-col items-center">
        {/* Connection Status */}
        <div className={`mb-3 text-sm px-3 py-1 rounded ${connected ? 'bg-green-600' : 'bg-red-600'}`}>
          {connected ? '● Connected' : '● Disconnected'}
        </div>
        
        <div className="mb-5 text-2xl">{message}</div>
        <div className="mb-3 text-xl">Room: {roomId}</div>
        
        {player && !isLocalGame && (
          <div className="mb-3 text-lg">
            You are: <span className="font-bold text-blue-400">Player {player}</span>
          </div>
        )}
        
        {gameStarted && (
          <div className="mb-3 text-lg">
            Current turn: <span className="font-bold text-green-400">{currentTurn}</span>
            {!isLocalGame && (
              <span className={`ml-2 text-sm ${isMyTurn ? 'text-green-400' : 'text-red-400'}`}>
                {isMyTurn ? '(Your turn!)' : '(Wait...)'}
              </span>
            )}
          </div>
        )}
        
        <div className="grid grid-cols-3 gap-1 mb-5">
          {board.map((_, i) => renderSquare(i))}
        </div>

        {/* Control buttons */}
        <div className="flex gap-2 mb-3">
          {(winner || isDraw) && (
            <button
              onClick={resetGame}
              className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
            >
              Play Again
            </button>
          )}
          <button
            onClick={clearAllAndRestart}
            className="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-2 rounded text-sm"
          >
            Clear & Restart
          </button>
        </div>
      </div>
    </div>
  );
};

export default TicTacToe;
