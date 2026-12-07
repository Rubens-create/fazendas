import { IsEnum, IsNumber, IsObject, IsOptional, IsString, Min } from 'class-validator';
import { FarmPropertyType } from '@prisma/client';

export class UpdateFarmDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsEnum(FarmPropertyType) propertyType?: FarmPropertyType;
  @IsOptional() @IsNumber() @Min(0) areaHectares?: number;
  @IsOptional() @IsString() culture?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsObject() relationData?: Record<string, string>;
}
