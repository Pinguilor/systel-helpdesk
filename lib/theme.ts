/**
 * Tema estacional. UN SOLO INTERRUPTOR: NEXT_PUBLIC_SEASONAL_THEME
 *  - 'christmas'               → Navidad (diciembre)
 *  - 'halloween'               → Halloween (octubre)
 *  - sin definir o 'none'      → interfaz original de Systel, sin tema
 * Cada tema se activa con <html data-theme="..."> y sus estilos viven en
 * app/<tema>.css; sin el atributo, sus clases ("hw-*", "xm-*") quedan inertes.
 */
export type SeasonalTheme = 'halloween' | 'christmas' | null;

const envTheme = process.env.NEXT_PUBLIC_SEASONAL_THEME;

// Navidad terminó (dic. 2026): sin variable vuelve la interfaz original.
export const ACTIVE_THEME: SeasonalTheme =
    envTheme === 'christmas' ? 'christmas' : envTheme === 'halloween' ? 'halloween' : null;

export const isHalloween = ACTIVE_THEME === 'halloween';
export const isChristmas = ACTIVE_THEME === 'christmas';
