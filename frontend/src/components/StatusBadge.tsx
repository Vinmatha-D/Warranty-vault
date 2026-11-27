import React from 'react';

interface StatusBadgeProps {
  status: 'ACTIVE' | 'EXPIRED' | 'CLAIMED' | 'NOT_ACTIVATED' | string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const normalized = status ? status.toUpperCase() : 'NOT_ACTIVATED';

  let bgClass = 'bg-gray-100 text-gray-700 border-gray-300';
  let label = 'Not Activated';

  if (normalized === 'ACTIVE') {
    bgClass = 'bg-green-100 text-green-800 border-green-300';
    label = 'Active Coverage';
  } else if (normalized === 'CLAIMED') {
    bgClass = 'bg-amber-100 text-amber-800 border-amber-300';
    label = 'Claim Filed';
  } else if (normalized === 'EXPIRED') {
    bgClass = 'bg-red-100 text-red-800 border-red-300';
    label = 'Warranty Expired';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${bgClass}`}>
      <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
};
