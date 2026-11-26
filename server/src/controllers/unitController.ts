import { Request, Response } from 'express';
import prisma from '../prisma';
import { createUnitSchema } from '../validators/schemas';

export const getUnits = async (req: Request, res: Response) => {
  try {
    const units = await prisma.unitOfMeasure.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
    });
    res.json(units);
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat satuan ukuran' });
  }
};

export const createUnit = async (req: Request, res: Response) => {
  try {
    const parseResult = createUnitSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { name, symbol } = parseResult.data;
    const unit = await prisma.unitOfMeasure.create({
      data: { name, symbol },
    });
    res.status(201).json(unit);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal membuat satuan ukuran' });
  }
};

export const deleteUnit = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.unitOfMeasure.update({
      where: { id },
      data: { isArchived: true },
    });
    res.json({ message: 'Satuan ukuran berhasil diarsipkan' });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menghapus satuan ukuran' });
  }
};
