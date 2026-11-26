import { Request, Response } from 'express';
import prisma from '../prisma';
import { createItemTypeSchema } from '../validators/schemas';

const DEFAULT_ITEM_TYPES = [
  { code: 'RAW_MATERIAL', name: 'Bahan Baku (Raw Material)', description: 'Bahan mentah utama produksi' },
  { code: 'WORK_IN_PROGRESS', name: 'Barang Setengah Jadi (WIP)', description: 'Komponen dalam proses rakit / olah' },
  { code: 'FINISHED_GOODS', name: 'Barang Jadi (Finished Goods)', description: 'Produk akhir siap jual' },
  { code: 'PACKAGING', name: 'Kemasan (Packaging)', description: 'Kardus, botol, plastik kemasan' },
  { code: 'SPAREPART', name: 'Sparepart / Suku Cadang', description: 'Sparepart mesin & alat produksi' },
];

export const getItemTypes = async (req: Request, res: Response) => {
  try {
    let types = await prisma.itemType.findMany({
      where: { isArchived: false },
      include: { _count: { select: { products: true } } },
      orderBy: { createdAt: 'asc' },
    });

    if (types.length === 0) {
      for (const item of DEFAULT_ITEM_TYPES) {
        await prisma.itemType.upsert({
          where: { code: item.code },
          update: {},
          create: item,
        });
      }
      types = await prisma.itemType.findMany({
        where: { isArchived: false },
        include: { _count: { select: { products: true } } },
        orderBy: { createdAt: 'asc' },
      });
    }

    res.json(types);
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat tipe material' });
  }
};

export const createItemType = async (req: Request, res: Response) => {
  try {
    const parseResult = createItemTypeSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { code, name, description } = parseResult.data;
    const itemType = await prisma.itemType.create({
      data: {
        code: code.toUpperCase().trim(),
        name,
        description,
      },
    });
    res.status(201).json(itemType);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal membuat tipe material' });
  }
};

export const deleteItemType = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.itemType.update({
      where: { id },
      data: { isArchived: true },
    });
    res.json({ message: 'Tipe material berhasil diarsipkan' });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menghapus tipe material' });
  }
};
