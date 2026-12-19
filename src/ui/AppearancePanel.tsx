import { useId, useState } from 'react';
import { type SettingsService } from '../app';
import { ACCENT_NAMES, THEME_PREFERENCES, type AppSettings } from '../domain';
import { ACCENT_LABELS, THEME_LABELS, UI_MESSAGES } from './messages';
import { useSettings } from './useSettings';

type AppearancePanelProps = {
  settingsService: SettingsService;
};

export function AppearancePanel({ settingsService }: AppearancePanelProps) {
  const settings = useSettings(settingsService);
  const [saveFailed, setSaveFailed] = useState(false);

  const headingId = useId();
  const themeName = useId();
  const accentName = useId();

  function handleChange(patch: Partial<AppSettings>) {
    const result = settingsService.update(patch);
    setSaveFailed(!result.ok);
  }

  return (
    <section className="appearance-panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="appearance-panel__title">
        {UI_MESSAGES.appearanceHeading}
      </h3>

      <fieldset className="appearance-panel__group">
        <legend className="field-label">{UI_MESSAGES.themeLegend}</legend>
        <div className="appearance-panel__options">
          {THEME_PREFERENCES.map((theme) => (
            <label key={theme} className="appearance-option">
              <input
                type="radio"
                className="appearance-option__input"
                name={themeName}
                value={theme}
                checked={settings.theme === theme}
                onChange={() => {
                  handleChange({ theme });
                }}
              />
              <span className="appearance-option__label">{THEME_LABELS[theme]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="appearance-panel__group">
        <legend className="field-label">{UI_MESSAGES.accentLegend}</legend>
        <div className="appearance-panel__options">
          {ACCENT_NAMES.map((accent) => (
            <label key={accent} className="appearance-option">
              <input
                type="radio"
                className="appearance-option__input"
                name={accentName}
                value={accent}
                checked={settings.accent === accent}
                onChange={() => {
                  handleChange({ accent });
                }}
              />
              <span
                className={`appearance-option__dot appearance-option__dot--${accent}`}
                aria-hidden="true"
              />
              <span className="appearance-option__label">{ACCENT_LABELS[accent]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {saveFailed ? (
        <p className="appearance-panel__alert" role="alert">
          {UI_MESSAGES.settingsSaveError}
        </p>
      ) : null}
    </section>
  );
}
