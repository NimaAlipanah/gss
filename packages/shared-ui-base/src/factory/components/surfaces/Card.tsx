import type {
  CardActionsProps,
  CardContentProps,
  CardHeaderProps,
  CardProps,
} from '../../../types';


export function CardFactory({ BaseCard }: { BaseCard: React.ComponentType<any> }) {
  return function Card({ children, variant = 'outlined', className = '', sx }: CardProps) {
    return (
      <BaseCard
        variant={variant === 'elevation' ? 'elevation' : 'outlined'}
        elevation={variant === 'elevation' ? 2 : 0}
        className={className}
        sx={sx}
      >
        {children}
      </BaseCard>
    );
  };
}

export function CardHeaderFactory({ BaseCardHeader }: { BaseCardHeader: React.ComponentType<any> }) {
  return function CardHeader({ title, subheader, action, className = '' }: CardHeaderProps) {
    return <BaseCardHeader title={title} subheader={subheader} action={action} className={className} />;
  };
}

export function CardContentFactory({ BaseCardContent }: { BaseCardContent: React.ComponentType<any> }) {
  return function CardContent({ children, className = '', sx }: CardContentProps) {
    return (
      <BaseCardContent className={className} sx={sx}>
        {children}
      </BaseCardContent>
    );
  };
}

export function CardActionsFactory({ BaseCardActions }: { BaseCardActions: React.ComponentType<any> }) {
  return function CardActions({ children, className = '' }: CardActionsProps) {
    return <BaseCardActions className={className}>{children}</BaseCardActions>;
  };
}
