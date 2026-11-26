import { Request, Response } from 'express';
import prisma from '../prisma';
import { createWarehouseSchema } from '../validators/schemas';

export const getWarehouses = async (req: Request, res: Response) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      where: { isArchived: false },
      include: {
        _count: { select: { sourceMovements: true, warehouseStocks: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(warehouses);
  } catch (error) {
    res.status(500).json({ error: 'Gagal mengambil data gudang' });
  }
};

export const createWarehouse = async (req: Request, res: Response) => {
  try {
    const parseResult = createWarehouseSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { name, code, type, location } = parseResult.data;

    const existingCode = await prisma.warehouse.findUnique({
      where: { code: code.toUpperCase() },
    });
    if (existingCode) {
      return res.status(400).json({ error: `Kode gudang '${code}' sudah digunakan.` });
    }

    const warehouse = await prisma.warehouse.create({
      data: {
        name,
        code: code.toUpperCase(),
        type,
        location,
      },
    });
    res.status(201).json(warehouse);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal membuat gudang' });
  }
};

export const updateWarehouse = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, code, type, location } = req.body;
    const warehouse = await prisma.warehouse.update({
      where: { id },
      data: {
        name,
        code: code ? String(code).toUpperCase() : undefined,
        type,
        location,
      },
    });
    res.json(warehouse);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal memperbarui gudang' });
  }
};

export const deleteWarehouse = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.warehouse.update({
      where: { id },
      data: { isArchived: true },
    });
    res.json({ message: 'Gudang berhasil diarsipkan' });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menghapus gudang' });
  }
};
