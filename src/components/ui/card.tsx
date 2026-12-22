import { View, type ViewProps } from 'react-native';

type CardProps = ViewProps & {
  className?: string;
};

export function Card({ className = '', style, ...props }: CardProps) {
  return (
    <View
      className={`rounded-card border border-border bg-surface ${className}`}
      style={style}
      {...props}
    />
  );
}
