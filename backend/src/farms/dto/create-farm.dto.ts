import { IsArray, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { FarmPropertyType } from '@prisma/client';

export class CreateFarmDto {
  @IsString() name!: string;
  @IsString() location!: string;
  @IsEnum(FarmPropertyType) propertyType!: FarmPropertyType;
  @IsNumber() @Min(0) areaHectares!: number;
  @IsString() culture!: string;
  @IsString() status!: string;
  @IsOptional() @IsArray() @IsString({ each: true }) propertyChecklist?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) environmentalChecklist?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) livestockChecklist?: string[];
}
