import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { translate, type MessageValues } from '@/lib/i18n/translate';

let current: Locale = DEFAULT_LOCALE;

/**
 * CodeMirror builds completions and widgets outside React, where useT() cannot
 * reach; the code editor keeps this in step with the interface language.
 */
export const setEditorLocale = (locale: Locale) => {
    current = locale;
};

/** t() for the editor's own pieces, in the language set above. */
export const et = (text: string, values?: MessageValues) => translate(current, text, values);
