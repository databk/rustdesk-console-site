import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { uiTranslations } from 'fumadocs-ui/i18n';
import { zhCN } from '@fumadocs/language/zh-cn';
import { i18n } from '@/lib/i18n';

export const translations = i18n.translations().extend(uiTranslations()).preset('zh', zhCN());

export function baseOptions(locale: string = i18n.defaultLanguage): BaseLayoutProps {
  return {
    nav: {
      title: 'RustDesk Console',
      url: `/${locale}`,
    },
  };
}
