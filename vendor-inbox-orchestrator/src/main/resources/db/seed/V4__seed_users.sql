INSERT INTO app_user (id, email, display_name, password_hash, role, enabled, created_at) VALUES
    ('b0000000-0000-4000-8000-000000000001', 'admin@vendorinbox.local', 'Admin Vendor Inbox',
     '$2a$10$HlU2d3WJW8k7mJ5C.uvNyORI9VMTXTunDw.jPnrYG8X/j4gkIQQvK', 'ADMIN', TRUE, '2026-01-05T09:00:00Z'),
    ('b0000000-0000-4000-8000-000000000002', 'analyst@vendorinbox.local', 'Analista Vendor Inbox',
     '$2a$10$EKQ98zFSmgjWsdc8gLvw8OkwdlAba0xEl41/We0afyHDCs3w21ytu', 'ANALYST', TRUE, '2026-01-05T09:00:00Z'),
    ('b0000000-0000-4000-8000-000000000003', 'viewer@vendorinbox.local', 'Visor Vendor Inbox',
     '$2a$10$a3MomDy3I/bq4sCWNq0rTOLZabDWnscmkRsSehC1WIR5Nt/D5MkGC', 'VIEWER', TRUE, '2026-01-05T09:00:00Z');
