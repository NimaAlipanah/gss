import MuiStepper from '@mui/material/Stepper';
import MuiStep from '@mui/material/Step';
import MuiStepLabel from '@mui/material/StepLabel';
import MuiStepContent from '@mui/material/StepContent';
import { StepButton } from '@mui/material';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
}

export interface StepperProps {
  steps: StepItem[];
  activeStepIndex: number;
  onStepClick?: (index: number) => void;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export function Stepper({
  steps,
  activeStepIndex,
  onStepClick,
  orientation = 'horizontal',
  className = '',
}: StepperProps) {
  return (
    <MuiStepper
      activeStep={activeStepIndex}
      orientation={orientation}
      className={className}
      role="navigation"
      aria-label="مراحل"
    >
      {steps.map((step, i) => (
        <MuiStep key={step.id} completed={i < activeStepIndex}>
          {onStepClick ? (
            <StepButton onClick={() => onStepClick(i)}>
              <MuiStepLabel optional={step.description}>{step.label}</MuiStepLabel>
            </StepButton>
          ) : (
            <MuiStepLabel optional={step.description}>{step.label}</MuiStepLabel>
          )}
          {orientation === 'vertical' && step.description && (
            <MuiStepContent>{step.description}</MuiStepContent>
          )}
        </MuiStep>
      ))}
    </MuiStepper>
  );
}
