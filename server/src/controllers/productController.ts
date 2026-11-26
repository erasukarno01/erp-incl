import { Request, Response } from 'express';
import prisma from '../prisma';
import { createProductSchema, updateProductSchema } from '../validators/schemas';

export const getProducts = async (req: Request, res: Response) => {
  try {
    const { search, categoryId, itemTypeId, includeArchived } = req.query;

    const where: any = {
      isArchived: includeArchived === 'true' ? undefined : false,
    };

    if (search) {
      where.OR = [
        { name: { contains: String(search), mode: 'insensitive' } },
        { sku: { contains: String(search), mode: 'insensitive' } },
      ];
    }
    if (categoryId) {
      where.categoryId = String(categoryId);
    }
    if (itemTypeId) {
      where.itemTypeId = String(itemTypeId);
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
        unit: true,
        itemType: true,
        warehouseStocks: {
          include: {
            warehouse: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: 'Gagal mengambil data produk' });
  }
};

export const getProductById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        unit: true,
        itemType: true,
        warehouseStocks: {
          include: {
            warehouse: { select: { id: true, name: true, code: true } },
          },
        },
        stockMovements: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { warehouse: true, targetWarehouse: true },
        },
        stockAdjustments: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { user: true },
        },
      },
    });

    if (!product) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ error: 'Gagal mengambil rincian produk' });
  }
};

export const createProduct = async (req: Request, res: Response) => {
  try {
    const parseResult = createProductSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const data = parseResult.data;

    // Cek apakah SKU sudah ada
    const existingSku = await prisma.product.findUnique({
      where: { sku: data.sku },
    });
    if (existingSku) {
      return res.status(400).json({ error: `SKU '${data.sku}' sudah terdaftar.` });
    }

    const product = await prisma.$transaction(async (tx) => {
      const newProd = await tx.product.create({
        data: {
          sku: data.sku,
          name: data.name,
          itemTypeId: data.itemTypeId || null,
          description: data.description || null,
          price: data.price,
          cost: data.cost,
          stock: data.stock,
          minStock: data.minStock,
          reorderLevel: data.reorderLevel,
          categoryId: data.categoryId || null,
          unitId: data.unitId || null,
        },
        include: {
          itemType: true,
          category: true,
          unit: true,
        },
      });

      // Jika ada initial stock dan warehouseId
      if (data.warehouseId && data.stock > 0) {
        await tx.warehouseStock.create({
          data: {
            productId: newProd.id,
            warehouseId: data.warehouseId,
            stock: data.stock,
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: newProd.id,
            warehouseId: data.warehouseId,
            type: 'IN',
            quantity: data.stock,
            notes: 'Initial stock saat pembuatan produk',
            userId: req.user?.id || null,
          },
        });
      }

      return newProd;
    });

    res.status(201).json(product);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal membuat produk' });
  }
};

export const updateProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const parseResult = updateProductSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const data = parseResult.data;

    if (data.sku) {
      const existingSku = await prisma.product.findUnique({
        where: { sku: data.sku },
      });
      if (existingSku && existingSku.id !== id) {
        return res.status(400).json({ error: `SKU '${data.sku}' sudah digunakan produk lain.` });
      }
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        sku: data.sku,
        name: data.name,
        itemTypeId: data.itemTypeId !== undefined ? data.itemTypeId : undefined,
        description: data.description !== undefined ? data.description : undefined,
        price: data.price !== undefined ? data.price : undefined,
        cost: data.cost !== undefined ? data.cost : undefined,
        minStock: data.minStock !== undefined ? data.minStock : undefined,
        reorderLevel: data.reorderLevel !== undefined ? data.reorderLevel : undefined,
        categoryId: data.categoryId !== undefined ? data.categoryId : undefined,
        unitId: data.unitId !== undefined ? data.unitId : undefined,
      },
      include: {
        itemType: true,
        category: true,
        unit: true,
        warehouseStocks: { include: { warehouse: true } },
      },
    });

    res.json(product);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal memperbarui produk' });
  }
};

export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    // Soft-delete untuk menjaga keutuhan riwayat audit
    await prisma.product.update({
      where: { id },
      data: { isArchived: true },
    });
    res.json({ message: 'Produk berhasil diarsipkan (soft deleted)' });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menghapus produk' });
  }
};
