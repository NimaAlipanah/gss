import { useState, Children, isValidElement, type ReactElement, type SyntheticEvent } from 'react';
import type { AccordionItemProps, AccordionProps } from '../../../types';


export function AccordionFactory({
  BaseBox,
  BaseAccordion,
  BaseAccordionSummary,
  BaseAccordionDetails,
  ExpandMoreIcon,
}: {
  BaseBox: React.ComponentType<any>;
  BaseAccordion: React.ComponentType<any>;
  BaseAccordionSummary: React.ComponentType<any>;
  BaseAccordionDetails: React.ComponentType<any>;
  ExpandMoreIcon: React.ComponentType<any>;
}) {
  return function Accordion({ allowMultiple = false, children, className = '' }: AccordionProps) {
    const items = Children.toArray(children).filter(
      (c): c is ReactElement<AccordionItemProps> => isValidElement(c),
    );
    const initialOpen = items.filter((c) => c.props.defaultExpanded).map((c) => c.props.id);
    const [expanded, setExpanded] = useState<string | string[]>(allowMultiple ? initialOpen : (initialOpen[0] ?? ''));
    const handleChange = (id: string) => (_: SyntheticEvent, isExp: boolean) => {
      setExpanded((prev) => {
        if (allowMultiple) {
          return isExp
            ? [...(Array.isArray(prev) ? prev : prev ? [String(prev)] : []), id]
            : (Array.isArray(prev) ? prev : []).filter((x) => x !== id);
        }
        return isExp ? id : ('' as string);
      });
    };
    return (
      <BaseBox className={className} sx={{ '& .MuiAccordion-root': { '&:before': { display: 'none' } } }}>
        {items.map((item) => {
          const { id, title, children: body, disabled } = item.props;
          const isExpanded = allowMultiple
            ? Array.isArray(expanded) && expanded.includes(id)
            : expanded === id;
          return (
            <BaseAccordion key={id} expanded={isExpanded} onChange={handleChange(id)} disabled={disabled} disableGutters>
              <BaseAccordionSummary expandIcon={<ExpandMoreIcon />} id={`accordion-head-${id}`} aria-controls={`accordion-content-${id}`}>
                {title}
              </BaseAccordionSummary>
              <BaseAccordionDetails id={`accordion-content-${id}`} role="region" aria-labelledby={`accordion-head-${id}`}>
                {body}
              </BaseAccordionDetails>
            </BaseAccordion>
          );
        })}
      </BaseBox>
    );
  };
}

export function AccordionItem(_props: AccordionItemProps) {
  return null;
}
