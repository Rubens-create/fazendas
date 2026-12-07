import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateFarmDto } from './create-farm.dto';
import { UpdateFarmDto } from './update-farm.dto';

describe('farm property type DTO validation', () => {
  const validTypes = ['PROPRIO', 'ARRENDADO'];

  it.each(validTypes)('accepts %s when creating a farm', async (propertyType) => {
    const dto = plainToInstance(CreateFarmDto, {
      name: 'Fazenda A',
      location: 'Franca, SP',
      areaHectares: 12,
      culture: 'SOJA',
      status: 'Ativa',
      propertyType,
    });

    await expect(validate(dto, { whitelist: true, forbidNonWhitelisted: true })).resolves.toHaveLength(0);
  });

  it.each(validTypes)('accepts %s when updating a farm', async (propertyType) => {
    const dto = plainToInstance(UpdateFarmDto, { propertyType });

    await expect(validate(dto, { whitelist: true, forbidNonWhitelisted: true })).resolves.toHaveLength(0);
  });

  it('rejects unsupported property types', async () => {
    const dto = plainToInstance(UpdateFarmDto, { propertyType: 'COMODATO' });
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });

    expect(errors).toEqual(expect.arrayContaining([
      expect.objectContaining({
        property: 'propertyType',
        constraints: expect.objectContaining({ isEnum: expect.any(String) }),
      }),
    ]));
  });
});
