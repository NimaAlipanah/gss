import { useState } from 'react';
import MuiAccordion from '@mui/material/Accordion';
import MuiAccordionSummary from '@mui/material/AccordionSummary';
import MuiAccordionDetails from '@mui/material/AccordionDetails';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Box } from '@mui/material';

export interface AccordionItemProps {
  id: string;
  title: React.ReactNode;
  children: React.ReactNode;
  defaultExpanded?: boolean;
  disabled?: boolean;
}

export interface AccordionProps {
  allowMultiple?: boolean;
  children: React.ReactElement<AccordionItemProps> | React.ReactElement<AccordionItemProps>[];
  className?: string;
}

export function Accordion({ allowMultiple = false, children, className = '' }: AccordionProps) {
  const items = Array.isArray(children) ? children : [children];
  const initialOpen = items
    .filter((c): c is React.ReactElement<AccordionItemProps> => Boolean(c.props?.defaultExpanded))
    .map((c) => c.props.id);
  const [expanded, setExpanded] = useState<string | string[]>(allowMultiple ? initialOpen : initialOpen[0] ?? '');

  const handleChange = (id: string) => (_: React.SyntheticEvent, isExp: boolean) => {
    setExpanded((prev) => {
      if (allowMultiple) {
        return isExp
          ? [...(Array.isArray(prev) ? prev : prev ? [prev] : []), id]
          : (Array.isArray(prev) ? prev : []).filter((x) => x !== id);
      }
      return isExp ? id : ('' as string);
    });
  };

  return (
    <Box className={className} sx={{ '& .MuiAccordion-root': { '&:before': { display: 'none' } } }}>
      {items.map((item) => {
        const { id, title, children: body, disabled } = item.props;
        const isExpanded = allowMultiple
          ? Array.isArray(expanded) && expanded.includes(id)
          : expanded === id;
        return (
          <MuiAccordion
            key={id}
            expanded={isExpanded}
            onChange={handleChange(id)}
            disabled={disabled}
            disableGutters
          >
            <MuiAccordionSummary expandIcon={<ExpandMoreIcon />} id={`accordion-head-${id}`} aria-controls={`accordion-content-${id}`}>
              {title}
            </MuiAccordionSummary>
            <MuiAccordionDetails id={`accordion-content-${id}`} role="region" aria-labelledby={`accordion-head-${id}`}>
              {body}
            </MuiAccordionDetails>
          </MuiAccordion>
        );
      })}
    </Box>
  );
}

export function AccordionItem(_props: AccordionItemProps) {
  return null;
}
