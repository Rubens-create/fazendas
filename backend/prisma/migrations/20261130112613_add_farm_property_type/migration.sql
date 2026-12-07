CREATE TYPE "FarmPropertyType" AS ENUM ('PROPRIO', 'ARRENDADO');

ALTER TABLE "public"."farms"
ADD COLUMN "property_type" "FarmPropertyType" NOT NULL DEFAULT 'PROPRIO';
