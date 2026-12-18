import { type IdeaService } from '../app';
import { type Idea } from '../domain';
import { BackupPanel } from './BackupPanel';
import { CopyPanel } from './CopyPanel';

type SettingsPanelProps = {
  ideaService: IdeaService;
  ideas: readonly Idea[];
};

export function SettingsPanel({ ideaService, ideas }: SettingsPanelProps) {
  return (
    <div className="settings-panel">
      <BackupPanel ideaService={ideaService} ideaCount={ideas.length} />
      <CopyPanel ideas={ideas} />
    </div>
  );
}
