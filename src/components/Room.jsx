import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Room = () => {
  const [room, setRoom] = useState('');
  const navigate = useNavigate();

  const handleCreateRoom = () => {
    const newRoom = Math.random().toString(36).substring(2, 7);
    navigate(`/room/${newRoom}`);
  };

  const handleJoinRoom = (e) => {
    e.preventDefault();
    if (room) {
      navigate(`/room/${room}`);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-800 text-white">
      <h1 className="text-4xl mb-8">Tic Tac Toe</h1>
      <button 
        onClick={handleCreateRoom} 
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded mb-4"
      >
        Create Room
      </button>
      <form onSubmit={handleJoinRoom}>
        <input 
          type="text" 
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          placeholder="Enter Room ID"
          className="bg-gray-700 text-white p-2 rounded mr-2"
        />
        <button 
          type="submit"
          className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded"
        >
          Join Room
        </button>
      </form>
    </div>
  );
};

export default Room;
