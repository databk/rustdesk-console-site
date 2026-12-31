import { useState, type SubmitEvent } from 'react';
import template from '../data/console-compose.yml?raw';
const registries = [
  'docker.io',
  'ghcr.io',
  'crpi-8wc5qc1w5xy96oh3.cn-hangzhou.personal.cr.aliyuncs.com',
];
const secret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
function download(name: string, content: string) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const commands =
  'test ! -e .env && chmod 600 console.env && mv -n console.env .env &&\ndocker compose config --quiet && docker compose up -d && docker compose ps';
export default function Wizard({ lang, pair }: { lang: string; pair: string[] | null }) {
  const t = (cn: string, en: string) => (lang === 'zh' ? cn : en);
  const [server, setServer] = useState(false),
    [db, setDb] = useState('sqlite'),
    [updater, setUpdater] = useState(false);
  const [output, setOutput] = useState<{ env: string; compose: string; port: number } | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const sql = db !== 'sqlite';
  const docs = '/' + lang + '/docs/';
  if (!pair)
    return (
      <a className="textlink" href={docs + 'deploy/'}>
        {t(
          '暂无已核实的版本组合，查看手动部署指南',
          'No verified pair. Read the manual deployment guide.',
        )}
      </a>
    );
  function generate(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pair) return;
    const data = new FormData(e.currentTarget);
    const get = (key: string) => String(data.get(key) ?? '');
    const port = Number(get('port'));
    if (server && port >= 21115 && port <= 21119) {
      setError(
        t(
          '端口与配套服务冲突，请选择 21115–21119 之外的端口。',
          'Choose a port outside 21115–21119 to avoid a server conflict.',
        ),
      );
      return;
    }
    const lines = [
      'JWT_SECRET=' + secret(),
      'CONSOLE_IMAGE_REGISTRY=' + registries[Number(get('registry'))],
      'DB_TYPE=' + db,
    ];
    if (sql) {
      lines.push(
        'DB_HOST=' + get('host'),
        'DB_PORT=' + Number(get('dbPort')),
        'DB_DATABASE=' + get('database'),
        'DB_USERNAME=' + get('user'),
        "DB_PASSWORD='" + get('password') + "'",
      );
      if (updater) lines.push('SYSTEM_UPDATE_MYSQL_EXCLUSIVE_SCHEMA=true');
    }
    if (server)
      lines.push(
        'SERVER_MANAGEMENT_TOKEN=' + secret(),
        'RUSTDESK_RELAY_ADDRESS=' + get('relay') + ':21117',
      );
    lines.push(
      'COMPOSE_PROFILES=' + [server && 'server', updater && 'updater'].filter(Boolean).join(','),
    );
    const images = updater
      ? template
      : template
          .replaceAll('rustdesk-console:latest', 'rustdesk-console:' + pair[0])
          .replace('rustdesk-console-web:latest', 'rustdesk-console-web:' + pair[1]);
    const compose = images.replace('21114:80', port + ':80');
    setOutput({ compose, env: lines.join('\n') + '\n', port });
  }
  return (
    <div className="wizard">
      <form
        id="config"
        className="panel"
        autoComplete="off"
        onSubmit={generate}
        onChange={() => {
          setError('');
          setOutput(null);
          setCopied(false);
        }}
      >
        <h2>01 · {t('部署场景', 'Deployment')}</h2>
        <label>
          {t('RustDesk 服务端', 'RustDesk server')}
          <select
            name="scenario"
            value={server ? 'new' : 'existing'}
            onChange={(e) => setServer(e.target.value === 'new')}
          >
            <option value="existing">
              {t('已有 hbbs / hbbr，仅安装控制台', 'Existing hbbs / hbbr')}
            </option>
            <option value="new">
              {t('从零搭建，包含配套服务端', 'New installation with companion server')}
            </option>
          </select>
        </label>
        {server && (
          <label>
            {t('中继主机名或 IPv4 地址，不含端口', 'Relay hostname or IPv4 without port')}
            <input
              name="relay"
              required
              pattern="[a-zA-Z0-9][a-zA-Z0-9.\-]*"
              placeholder="relay.example.com"
            />
          </label>
        )}
        <label>
          {t('控制台端口', 'Console port')}
          <input name="port" required type="number" min="1" max="65535" defaultValue="21114" />
        </label>
        <label>
          {t('控制台镜像源', 'Console registry')}
          <select name="registry">
            <option value="0">Docker Hub</option>
            <option value="1">GitHub Container Registry</option>
            <option value="2">Alibaba Cloud ACR</option>
          </select>
        </label>
        <h2>02 · {t('数据和更新', 'Data and updates')}</h2>
        <label>
          {t('数据库', 'Database')}
          <select name="db" value={db} onChange={(e) => setDb(e.target.value)}>
            <option value="sqlite">SQLite</option>
            <option value="mysql">MySQL</option>
            <option value="mariadb">MariaDB</option>
          </select>
        </label>
        {sql && (
          <>
            <p>
              {t(
                '使用容器可访问的已有数据库。密码不支持单引号或反斜杠。',
                'Use an existing database accessible from the container. Single quotes and backslashes in passwords are unsupported.',
              )}
            </p>
            <label>
              {t('数据库主机', 'Database host')}
              <input required name="host" pattern="[a-zA-Z0-9][a-zA-Z0-9.\-]*" />
            </label>
            <label>
              {t('数据库端口', 'Database port')}
              <input required type="number" min="1" max="65535" name="dbPort" defaultValue="3306" />
            </label>
            <label>
              {t('数据库名', 'Database name')}
              <input
                required
                name="database"
                pattern="[a-zA-Z0-9_]+"
                defaultValue="rustdesk_console"
              />
            </label>
            <label>
              {t('用户名', 'Username')}
              <input
                required
                name="user"
                pattern="[a-zA-Z0-9_.\-]+"
                defaultValue="rustdesk_console"
              />
            </label>
            <label>
              {t('密码', 'Password')}
              <input
                type="password"
                autoComplete="new-password"
                name="password"
                required
                pattern={"[^'\\\\]+"}
              />
            </label>
          </>
        )}
        <label className="check">
          <input
            type="checkbox"
            name="updater"
            checked={updater}
            onChange={(e) => setUpdater(e.target.checked)}
          />
          {t('启用界面更新器', 'Enable in-app updates')}
        </label>
        {updater && (
          <p>
            {t(
              '更新器会挂载 Docker 套接字，具有管理宿主机容器的权限。',
              'The updater mounts the Docker socket and can manage host containers.',
            )}
          </p>
        )}
        {updater && sql && (
          <label className="check">
            <input required type="checkbox" />
            {t('确认此数据库仅供 Console 使用', 'This schema is dedicated to Console')}
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="cta" type="submit">
          {output
            ? t('重新生成并更换密钥', 'Regenerate and rotate secrets')
            : t('生成配置文件', 'Generate files')}
        </button>
      </form>
      <div>
        <section className="panel result" aria-live="polite">
          <h2>03 · {t('下载与运行', 'Download and run')}</h2>
          <p>
            {updater ? (
              t(
                '更新模式使用官方 :latest 标签，实际版本以拉取时为准。',
                'Managed updates require official :latest tags. Versions are resolved at pull time.',
              )
            ) : (
              <>
                Console {pair[0]} · Web UI {pair[1]}
              </>
            )}
          </p>
          {output ? (
            <>
              <p>
                {t(
                  '将两个文件放在同一空目录中，下方命令会将 console.env 改名为 .env，已有 .env 时停止。在该目录的 Linux 终端执行下方命令。',
                  'Place both files in an empty directory. The commands rename console.env to .env and stop if .env exists. Run these commands there on Linux.',
                )}
              </p>
              <div className="files">
                <button onClick={() => download('docker-compose.yml', output.compose)}>
                  ↓ docker-compose.yml
                </button>
                <button onClick={() => download('console.env', output.env)}>↓ console.env</button>
              </div>
              <pre>{commands}</pre>
              <button
                className="textlink"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(commands);
                    setCopied(true);
                  } catch {
                    window
                      .getSelection()
                      ?.selectAllChildren(document.querySelector('.result pre')!);
                  }
                }}
              >
                {copied ? t('已复制', 'Copied') : t('复制命令', 'Copy commands')}
              </button>
              <p>
                TCP {output.port}
                {server ? ' · TCP 21115–21119 · UDP 21116' : ''}
              </p>
              <p>
                {t(
                  '先限制控制台访问，再从可信网络打开',
                  'Restrict access, then open from a trusted network',
                )}{' '}
                http://&lt;IP&gt;:{output.port}/setup
              </p>
              {server && (
                <p>
                  {t(
                    '在服务器管理连接中填写 http://hbbs:21120 和 .env 中的 SERVER_MANAGEMENT_TOKEN。',
                    'Use http://hbbs:21120 and SERVER_MANAGEMENT_TOKEN from .env in Server Management.',
                  )}
                </p>
              )}
              <a className="textlink" href={docs}>
                {t('接入第一台设备', 'Connect a device')} →
              </a>
            </>
          ) : (
            <p>
              {t(
                '确认左侧参数后，在本机生成 docker-compose.yml 和 console.env。修改配置后请重新下载两个文件。',
                'Generate docker-compose.yml and console.env locally. Download both files again after changing your options.',
              )}
            </p>
          )}
        </section>
        <section className="panel">
          <h2>{t('其他安装方式', 'Other installation methods')}</h2>
          <a className="textlink" href={docs + 'install/'}>
            Linux · Windows · macOS · NAS · OpenWrt →
          </a>
        </section>
      </div>
    </div>
  );
}
