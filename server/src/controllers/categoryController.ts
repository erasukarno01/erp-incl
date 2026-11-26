import { Request, Response } from 'express';
import prisma from '../prisma';
import { createCategorySchema } from '../validators/schemas';

export const getCategories = async (req: Request, res: Response) => {
  try {
    const categories = await prisma.category.findMany({
      where: { isArchived: false },
      include: { _count: { select: { products: true } } },
      orderBy: { name: 'asc' },
    });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat kategori' });
  }
};

export const createCategory = async (req: Request, res: Response) => {
  try {
    const parseResult = createCategorySchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { name, description } = parseResult.data;
    const category = await prisma.category.create({
      data: { name, description },
    });
    res.status(201).json(category);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal membuat kategori' });
  }
};

export const deleteCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.category.update({
      where: { id },
      data: { isArchived: true },
    });
    res.json({ message: 'Kategori berhasil diarsipkan' });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menghapus kategori' });
  }
};
