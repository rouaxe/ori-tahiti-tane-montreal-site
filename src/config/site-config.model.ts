/**
 * Réglages publics du site. Aucun secret ici : l'adresse Supabase et la clé « publishable »
 * sont faites pour être visibles. Les droits sont vérifiés par la base de données.
 */
export interface SiteConfig { siteUrl: string; supabaseUrl: string; supabaseKey: string; demo: boolean }
