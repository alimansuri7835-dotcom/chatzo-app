import React from 'react';
import { TreasureChestLeaderboard } from '../room/TreasureChestLeaderboard';

export const GlobalRocketLeaderboard: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  return <TreasureChestLeaderboard onClose={onClose} />;
};
