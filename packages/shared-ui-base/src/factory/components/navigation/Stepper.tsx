import type { StepperProps } from '../../../types';


export function StepperFactory({
  BaseStepper,
  BaseStep,
  BaseStepLabel,
  BaseStepContent,
  BaseStepButton,
}: {
  BaseStepper: React.ComponentType<any>;
  BaseStep: React.ComponentType<any>;
  BaseStepLabel: React.ComponentType<any>;
  BaseStepContent: React.ComponentType<any>;
  BaseStepButton: React.ComponentType<any>;
}) {
  return function Stepper({
    steps,
    activeStepIndex,
    onStepClick,
    orientation = 'horizontal',
    className = '',
  }: StepperProps) {
    return (
      <BaseStepper
        activeStep={activeStepIndex}
        orientation={orientation}
        className={className}
        role="navigation"
        aria-label="مراحل"
      >
        {steps.map((step, i) => (
          <BaseStep key={step.id} completed={i < activeStepIndex}>
            {onStepClick ? (
              <BaseStepButton onClick={() => onStepClick(i)}>
                <BaseStepLabel optional={step.description}>{step.label}</BaseStepLabel>
              </BaseStepButton>
            ) : (
              <BaseStepLabel optional={step.description}>{step.label}</BaseStepLabel>
            )}
            {orientation === 'vertical' && step.description && (
              <BaseStepContent>{step.description}</BaseStepContent>
            )}
          </BaseStep>
        ))}
      </BaseStepper>
    );
  };
}
