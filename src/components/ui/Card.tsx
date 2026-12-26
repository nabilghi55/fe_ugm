import React from 'react';
import { twMerge } from 'tailwind-merge';

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  return (
    <div className={twMerge('rounded-lg border border-slate-200 bg-white p-5', className)}>
      {children}
    </div>
  );
};
