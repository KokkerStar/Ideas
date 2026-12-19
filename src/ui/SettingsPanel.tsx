import { type IdeaService, type SettingsService } from '../app';
import { type Idea } from '../domain';
import { AppearancePanel } from './AppearancePanel';
import { BackupPanel } from './BackupPanel';
import { CopyPanel } from './CopyPanel';

type SettingsPanelProps = {
  ideaService: IdeaService;
  settingsService: SettingsService;
  ideas: readonly Idea[];
};

export function SettingsPanel({ ideaService, settingsService, ideas }: SettingsPanelProps) {
  return (
    <div className="settings-panel">
      <AppearancePanel settingsService={settingsService} />
      <BackupPanel ideaService={ideaService} ideaCount={ideas.length} />
      <CopyPanel ideas={ideas} />
    </div>
  );
}
