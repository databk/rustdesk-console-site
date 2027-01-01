export const repo = 'https://github.com/databk/rustdesk-console';
const main = repo + '/blob/main/';
export const license = main + 'LICENSE';
export const installGuide = (lang: string) =>
  main + (lang === 'zh' ? 'README.zh-CN.md#部署方式怎么选' : 'README.md#-quick-start');
