import React from 'react';
import {Composition} from 'remotion';
import {PipelineValidation} from './PipelineValidation';
import {VIDEO} from './sceneParams';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id={VIDEO.compositionId}
      component={PipelineValidation}
      durationInFrames={VIDEO.durationInFrames}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
  );
};