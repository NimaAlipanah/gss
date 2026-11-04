import type { CSSProperties } from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { PresentationNode } from '../presentationTypes';
import { usePresentationSpecDir } from '../context/PresentationSpecDirContext';
import { usePresentationTemplates } from '../context/PresentationTemplatesContext';
import { usePresentationValues } from '../context/PresentationValuesContext';
import { expandPresentationTemplateInstance } from '../expandPresentationTemplate';
import { applyPresentationNodeStateVariants } from './stateVariants';
import { isPresentationNodeVisible } from './visibility';
import { renderPresentationNodeType } from './renderPresentationNodeType';

export type PresentationNodeViewProps = {
  node: PresentationNode;
};

export function PresentationNodeView({ node }: PresentationNodeViewProps) {
  const theme = useTheme();
  const { values } = usePresentationValues();
  const presentationDir = usePresentationSpecDir();
  const templates = usePresentationTemplates();
  const resolvedNode = applyPresentationNodeStateVariants(node, values);

  if (!isPresentationNodeVisible(resolvedNode.showWhen, values)) {
    return null;
  }

  if (resolvedNode.type === 'template') {
    const templateId = typeof resolvedNode.template === 'string' ? resolvedNode.template.trim() : '';
    const def = templateId ? templates.get(templateId) : undefined;
    if (!def) {
      return (
        <Typography variant="body2" color="error" component="div">
          الگوی نمایش یافت نشد: <code>{templateId || '—'}</code>
        </Typography>
      );
    }
    const expanded = expandPresentationTemplateInstance(resolvedNode, def, {
      palette: theme.palette,
      rowValues: values,
    });
    return <PresentationNodeView node={expanded} />;
  }

  const renderChild = (child: PresentationNode) => (
    <PresentationNodeView key={child.id} node={child} />
  );

  const styleHandledByRenderer =
    resolvedNode.type === 'card' ||
    resolvedNode.type === 'panel' ||
    resolvedNode.type === 'typography' ||
    resolvedNode.type === 'icon' ||
    resolvedNode.type === 'button';
  const outerStyle = styleHandledByRenderer ? undefined : (resolvedNode.style as CSSProperties | undefined);

  return (
    <Box
      component="section"
      data-presentation-node-id={resolvedNode.id}
      dir={presentationDir}
      style={outerStyle}
      sx={{ maxWidth: '100%', height: '100%' }}
    >
      {renderPresentationNodeType({ node: resolvedNode, renderChild })}
    </Box>
  );
}
