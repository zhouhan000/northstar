import { CURRENT_SCHEMA_VERSION } from '@/data/migrations';
import { useStore } from '@/store';
import { DataTools } from '@/ui/DataTools';
import { PageHeader } from '@/ui/layout/PageHeader';
import { Button, Ledger } from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';
import { version } from '../../../../package.json';
import { Preferences } from './Preferences';

export function SettingsPage() {
  const { store, exportCurrent } = useWorkspace();
  const settings = useStore(store, (state) => state.data.settings);
  const { lastExportedAt, ...prefs } = settings;

  return (
    <>
      <PageHeader
        title="设置与数据"
        summary="管理工作区偏好、备份和浏览器中的本地数据。"
        action={<Button onClick={exportCurrent}>导出数据</Button>}
      />
      <div className="settings-jumps">
        <Button
          variant="text"
          onClick={() =>
            document.getElementById('preferences-heading')?.focus()
          }
        >
          偏好设置
        </Button>
        <Button
          variant="text"
          onClick={() => document.getElementById('data-heading')?.focus()}
        >
          数据与备份
        </Button>
      </div>
      <div className="settings-grid">
        <Preferences key={JSON.stringify(prefs)} settings={settings} />
        <div className="settings-aside">
          <DataTools />
          <section aria-labelledby="about-heading" className="stack about">
            <div className="section-heading">
              <h2 id="about-heading">关于</h2>
            </div>
            <Ledger
              label="NORTHSTAR 版本信息"
              columns={[{ title: '项目' }, { title: '值', numeric: true }]}
              rows={[
                { key: 'app', cells: ['应用版本', version] },
                { key: 'schema', cells: ['数据版本', CURRENT_SCHEMA_VERSION] },
                {
                  key: 'export',
                  cells: [
                    '最近导出',
                    lastExportedAt
                      ? new Intl.DateTimeFormat('zh-CN', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                          timeZone: settings.timezone,
                        }).format(new Date(lastExportedAt))
                      : '尚未导出',
                  ],
                },
              ]}
            />
          </section>
        </div>
      </div>
    </>
  );
}
