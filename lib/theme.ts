/**
 * Tema estacional. UN SOLO INTERRUPTOR: NEXT_PUBLIC_SEASONAL_THEME
 *  - sin definir o 'christmas' → Navidad (diciembre)
 *  - 'halloween'               → Halloween (octubre)
 *  - 'none'                    → interfaz original, sin tema
 * Cada tema se activa con <html data-theme="..."> y sus estilos viven en
 * app/<tema>.css; sin el atributo, sus clases ("hw-*", "xm-*") quedan inertes.
 */
export type SeasonalTheme = 'halloween' | 'christmas' | null;

const envTheme = process.env.NEXT_PUBLIC_SEASONAL_THEME;

export const ACTIVE_THEME: SeasonalTheme =
    envTheme === 'none' ? null : envTheme === 'halloween' ? 'halloween' : 'christmas';

export const isHalloween = ACTIVE_THEME === 'halloween';
export const isChristmas = ACTIVE_THEME === 'christmas';
