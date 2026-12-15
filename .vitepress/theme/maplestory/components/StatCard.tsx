import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon?: React.ReactNode;
  highlight?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, subValue, icon, highlight }) => {
  return (
    <div className={`maple-force-card${highlight ? ' is-highlighted' : ''}`}>
      <div>{label}</div>
      <strong>{value.toLocaleString()}</strong>
      <span>{icon && <span aria-hidden="true">{icon}</span>}{subValue}</span>
    </div>
  );
};

export default StatCard;
