import { z } from 'zod';

const coordsSchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
  })
  .nullable()
  .optional();

export const routeCalculationSchema = z.object({
  originAddress: z.string().trim().min(2, 'Origin address is required').max(300),
  destinationAddress: z.string().trim().max(300).optional().default(''),
  originCoords: coordsSchema,
  destinationCoords: coordsSchema,
  dropPoints: z
    .array(
      z.object({
        address: z.string().trim().min(2, 'Drop point address is required').max(300),
        coords: coordsSchema,
      })
    )
    .optional()
    .default([]),
});
