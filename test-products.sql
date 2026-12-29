-- Тестові товари з локальної бази ERASERHEAD. Товари з такою самою назвою пропускаються.
-- Наприкінці виводяться Id доданих товарів: за ними їх можна видалити.
SET client_encoding = UTF8;
BEGIN;
CREATE TEMP TABLE added (id int) ON COMMIT DROP;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Baphomet Te', 'Archive print', 2200.0, 'Tops', 'https://i.postimg.cc/VLXtMqpN/photo-1-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Baphomet Te') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',0),('M',2),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Vamp Hoodie', 'Zip-up heavy cotton', 4500.0, 'Tops', 'https://i.postimg.cc/4y9JD1Vs/photo-10-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Vamp Hoodie') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',4),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Spike Choker', 'Industrial leather', 1200.0, 'Accessories', 'https://i.postimg.cc/4y9JD1Vx/photo-11-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Spike Choker') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Metal Belt', 'Triple stud', 1800.0, 'Accessories', 'https://i.postimg.cc/kGbn0yK5/photo-12-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, '2300.0'::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Metal Belt') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Cargo Pants', 'Multi-pocket', 5100.0, 'Pants', 'https://i.postimg.cc/KjMZ65B4/photo-13-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Cargo Pants') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',0),('M',0),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Leather Vest', 'Utility biker', 3900.0, 'Tops', 'https://i.postimg.cc/mkHbvSCt/photo-14-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Leather Vest') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',9),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Cyber Mask', 'Techwear cover', 1500.0, 'Accessories', 'https://i.postimg.cc/kDPnqtvB/photo-16-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Cyber Mask') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Archive Kni', 'Distressed sweater', 3200.0, 'Tops', 'https://i.postimg.cc/9zHWCqY4/photo-17-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Archive Kni') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Skull Chain', 'Silver pendant', 900.0, 'Accessories', 'https://i.postimg.cc/JtC1MB5H/photo-18-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Skull Chain') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Flare Denim', 'Black flared', 4300.0, 'Pants', 'https://i.postimg.cc/6pwvh7xx/photo-2-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Flare Denim') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Matrix Coat', 'Long leather', 12500.0, 'Outerwear', 'https://i.postimg.cc/0r18PJ0c/photo-21-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, '16200.0'::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Matrix Coat') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Cross Beanie', 'Embroidered', 1100.0, 'Headwear', 'https://i.postimg.cc/59YL9dSZ/photo-22-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Cross Beanie') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Goth Corset', 'Waist vest', 2800.0, 'Tops', 'https://i.postimg.cc/vDwQb6tP/photo-23-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Goth Corset') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Void Tee', 'Oversized black', 1900.0, 'Tops', 'https://i.postimg.cc/PNntT8Q3/photo-24-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Void Tee') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Demon Bag', 'Leather shoulder', 3600.0, 'Accessories', 'https://i.postimg.cc/DfJLfkcV/photo-25-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Demon Bag') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Ripped Top', 'Mesh distressed', 2400.0, 'Tops', 'https://i.postimg.cc/nVjBVb1F/photo-26-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Ripped Top') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',0),('M',0),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Ghost Glove', 'Leather arm', 1300.0, 'Accessories', 'https://i.postimg.cc/8kJMkQbc/photo-28-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Ghost Glove') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Pentagram Tee', 'Graphic occult', 2100.0, 'Tops', 'https://i.postimg.cc/1Rk6fCWt/photo-29-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, '2700.0'::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Pentagram Tee') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Shadow Jeans', 'Slim black', 3800.0, 'Pants', 'https://i.postimg.cc/rwcr9d2k/photo-3-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Shadow Jeans') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Wraith Scarf', 'Long knit', 1600.0, 'Accessories', 'https://i.postimg.cc/tRKPYSrZ/photo-30-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Wraith Scarf') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Obsidian Pant', 'Waxed denim', 4900.0, 'Pants', 'https://i.postimg.cc/sfkSv6nx/photo-31-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Obsidian Pant') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Crow Jacket', 'Faux fur', 7200.0, 'Outerwear', 'https://i.postimg.cc/gcCRnSM6/photo-32-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Crow Jacket') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',0),('M',0),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Bones Ring', 'Skull silver', 700.0, 'Accessories', 'https://i.postimg.cc/tRKPYSrF/photo-33-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Bones Ring') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Drip Hoodie', 'Bleached black', 4100.0, 'Tops', 'https://i.postimg.cc/ZYG3C7fp/photo-34-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Drip Hoodie') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Chrome Bag', 'Silver hardware', 3400.0, 'Accessories', 'https://i.postimg.cc/PfgZP36Q/photo-35-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, '4400.0'::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Chrome Bag') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',8),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Blade Earring', 'Sword drop', 500.0, 'Accessories', 'https://i.postimg.cc/h4kxfyCs/photo-36-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Blade Earring') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Hell Gaiter', 'Neck mask', 900.0, 'Accessories', 'https://i.postimg.cc/pVw8pG0k/photo-37-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Hell Gaiter') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',0),('M',0),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Lace Vest', 'Sheer layering', 2100.0, 'Tops', 'https://i.postimg.cc/h4kxfyCy/photo-38-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Lace Vest') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Punk Chaps', 'Layered denim', 3300.0, 'Pants', 'https://i.postimg.cc/h4kxfyC5/photo-39-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Punk Chaps') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Goth Shorts', 'Bermuda raw', 2700.0, 'Pants', 'https://i.postimg.cc/cLZncKG0/photo-4-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Goth Shorts') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Grim Tee', 'Reaper graphic', 2000.0, 'Tops', 'https://i.postimg.cc/L6jPft7v/photo-40-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Grim Tee') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Bat Pins', 'Metal set', 400.0, 'Accessories', 'https://i.postimg.cc/hPVmxLw0/photo-41-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, '500.0'::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Bat Pins') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Onyx Chain', 'Stone beaded', 1200.0, 'Accessories', 'https://i.postimg.cc/zXThWCM7/photo-42-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Onyx Chain') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Spike Cap', 'Distressed hat', 1600.0, 'Headwear', 'https://i.postimg.cc/9Fy9TdSJ/photo-43-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Spike Cap') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Plague Mask', 'Modern doctor', 2800.0, 'Accessories', 'https://i.postimg.cc/rF54W1bh/photo-44-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Plague Mask') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Buckle Belt', 'Double prong', 2100.0, 'Accessories', 'https://i.postimg.cc/zXThWCM2/photo-45-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Buckle Belt') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Vamp Corset', 'Lace-up front', 3100.0, 'Tops', 'https://i.postimg.cc/c4f3YRjb/photo-46-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Vamp Corset') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Neo Trousers', 'Straight leg', 4600.0, 'Pants', 'https://i.postimg.cc/L6jPftwK/photo-47-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Neo Trousers') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',0),('M',0),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Web Sweater', 'Spider web', 3500.0, 'Tops', 'https://i.postimg.cc/Dy1GsrH7/photo-48-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, '4600.0'::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Web Sweater') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Bondage Pant', 'Strapped black', 5400.0, 'Pants', 'https://i.postimg.cc/zXThWC6J/photo-49-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Bondage Pant') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',0),('L',0)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Skull Socks', 'Printed crew', 600.0, 'Accessories', 'https://i.postimg.cc/K8FM5Khm/photo-5-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Skull Socks') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Ritual Robe', 'Hooded coat', 8900.0, 'Outerwear', 'https://i.postimg.cc/027SmYFP/photo-50-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Ritual Robe') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',6)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Zip Pants', 'Transformable', 4700.0, 'Pants', 'https://i.postimg.cc/Y0Wp5xYH/photo-6-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 't'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Zip Pants') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',9),('M',5),('L',3)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Vamp Vest', 'Studded denim', 2600.0, 'Tops', 'https://i.postimg.cc/7h2xFN04/photo-7-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Vamp Vest') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',1),('M',1),('L',1)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
WITH p AS (INSERT INTO "Products" ("Name","Description","Price","Category","ImageURL","Images","Silhouette","Fabric","SizeChartJson","ColorsJson","IsPreOrder","OldPrice","IsNew","NewUntil","Gender","Weight")
  SELECT 'Nail Ring', 'Claw metal', 800.0, 'Accessories', 'https://i.postimg.cc/0jw8TCDx/photo-8-2026-03-24-16-48-12.png', '{}'::text[], 'OVERSIZED', '100% COTTON', NULL, NULL, 'f'::boolean, NULL::numeric, 'f'::boolean, NULL::timestamptz, 'Unisex', '100'::numeric
  WHERE NOT EXISTS (SELECT 1 FROM "Products" WHERE "Name" = 'Nail Ring') RETURNING "Id"),
s AS (INSERT INTO "ProductSizes" ("ProductId","Size","Quantity") SELECT p."Id", v.size, v.qty FROM p, (VALUES ('S',10),('M',10),('L',10)) v(size, qty))
INSERT INTO added SELECT "Id" FROM p;
SELECT string_agg(id::text, ',' ORDER BY id) AS added_ids FROM added;
COMMIT;
