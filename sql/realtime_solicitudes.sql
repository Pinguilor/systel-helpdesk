-- ============================================================================
-- Habilita Supabase Realtime para la bandeja de Solicitudes del Bodeguero.
-- Idempotente: puede ejecutarse varias veces sin error.
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'solicitudes_materiales',
        'solicitudes_devoluciones',
        'proyecto_material_custodia',
        'proyecto_devolucion_lotes'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (
            SELECT 1 FROM pg_tables
            WHERE schemaname = 'public' AND tablename = t
        ) AND NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = t
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        END IF;
    END LOOP;
END $$;
