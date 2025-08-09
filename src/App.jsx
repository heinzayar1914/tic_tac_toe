import React from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import Room from './components/Room';
import TicTacToe from './components/TicTacToe';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Room />} />
        <Route path="/room/:roomId" element={<TicTacToe />} />
      </Routes>
    </Router>
  );
}

export default App;
