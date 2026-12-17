import React from 'react';
import { GiftGalleryModal } from './GiftGalleryModal';
import { useApp } from '../../context/AppContext';

export const GiftGalleryScreen: React.FC = () => {
  const { navigateBack } = useApp();

  return <GiftGalleryModal isOpen={true} onClose={navigateBack} />;
};
