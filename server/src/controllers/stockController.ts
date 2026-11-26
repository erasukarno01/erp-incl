import { Request, Response } from 'express';
import prisma from '../prisma';
import { stockMovementSchema, stockAdjustmentSchema } from '../validators/schemas';

export const getStockMovements = async (req: Request, res: Response) => {
  try {
    const movements = await prisma.stockMovement.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        targetWarehouse: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json(movements);
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat riwayat mutasi stok' });
  }
};

export const createStockMovement = async (req: Request, res: Response) => {
  try {
    const parseResult = stockMovementSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const {
      productId,
      warehouseId,
      targetWarehouseId,
      type,
      quantity,
      batchNo,
      workOrderNo,
      reference,
      notes,
    } = parseResult.data;

    const currentUserId = req.user?.id || null;

    // Eksekusi mutasi dengan transaksi interaktif terisolasi untuk mencegah race condition
    const movement = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
      });

      if (!product || product.isArchived) {
        throw new Error('Produk tidak ditemukan atau telah diarsipkan');
      }

      // KASUS 1: TRANSFER ANTAR GUDANG
      if (type === 'TRANSFER') {
        if (!warehouseId || !targetWarehouseId) {
          throw new Error('Transfer antar gudang memerlukan gudang asal dan gudang tujuan');
        }
        if (warehouseId === targetWarehouseId) {
          throw new Error('Gudang asal dan tujuan tidak boleh sama');
        }

        const [sourceWh, targetWh] = await Promise.all([
          tx.warehouse.findUnique({ where: { id: warehouseId } }),
          tx.warehouse.findUnique({ where: { id: targetWarehouseId } }),
        ]);

        if (!sourceWh || sourceWh.isArchived) throw new Error('Gudang asal tidak valid');
        if (!targetWh || targetWh.isArchived) throw new Error('Gudang tujuan tidak valid');

        const sourceStock = await tx.warehouseStock.findUnique({
          where: { productId_warehouseId: { productId, warehouseId } },
        });

        if (!sourceStock || sourceStock.stock < quantity) {
          throw new Error(
            `Stok di gudang ${sourceWh.name} tidak mencukupi untuk transfer (Tersedia: ${
              sourceStock?.stock || 0
            }, Diminta: ${quantity})`
          );
        }

        // Kurangi gudang asal
        await tx.warehouseStock.update({
          where: { productId_warehouseId: { productId, warehouseId } },
          data: { stock: { decrement: quantity } },
        });

        // Tambah gudang tujuan (upsert)
        await tx.warehouseStock.upsert({
          where: { productId_warehouseId: { productId, warehouseId: targetWarehouseId } },
          update: { stock: { increment: quantity } },
          create: { productId, warehouseId: targetWarehouseId, stock: quantity },
        });

        // Total aggregate product stock tetap sama karena perpindahan internal
        return await tx.stockMovement.create({
          data: {
            productId,
            warehouseId,
            targetWarehouseId,
            type: 'TRANSFER',
            quantity,
            batchNo,
            workOrderNo,
            reference,
            notes,
            userId: currentUserId,
          },
          include: {
            product: { select: { name: true, sku: true } },
            warehouse: { select: { name: true } },
            targetWarehouse: { select: { name: true } },
          },
        });
      }

      // KASUS 2: PENAMBAHAN STOK (IN, PRODUCTION_OUTPUT)
      if (type === 'IN' || type === 'PRODUCTION_OUTPUT') {
        await tx.product.update({
          where: { id: productId },
          data: { stock: { increment: quantity } },
        });

        if (warehouseId) {
          await tx.warehouseStock.upsert({
            where: { productId_warehouseId: { productId, warehouseId } },
            update: { stock: { increment: quantity } },
            create: { productId, warehouseId, stock: quantity },
          });
        }
      }

      // KASUS 3: PENGURANGAN STOK (OUT, ISSUE_TO_PRODUCTION, SCRAP)
      if (type === 'OUT' || type === 'ISSUE_TO_PRODUCTION' || type === 'SCRAP') {
        if (product.stock < quantity) {
          throw new Error(
            `Stok total produk ${product.name} tidak mencukupi (Tersedia: ${product.stock}, Diminta: ${quantity})`
          );
        }

        if (warehouseId) {
          const whStock = await tx.warehouseStock.findUnique({
            where: { productId_warehouseId: { productId, warehouseId } },
          });

          if (!whStock || whStock.stock < quantity) {
            const wh = await tx.warehouse.findUnique({ where: { id: warehouseId } });
            throw new Error(
              `Stok di gudang ${wh?.name || warehouseId} tidak mencukupi (Tersedia: ${
                whStock?.stock || 0
              }, Diminta: ${quantity})`
            );
          }

          await tx.warehouseStock.update({
            where: { productId_warehouseId: { productId, warehouseId } },
            data: { stock: { decrement: quantity } },
          });
        }

        await tx.product.update({
          where: { id: productId },
          data: { stock: { decrement: quantity } },
        });
      }

      return await tx.stockMovement.create({
        data: {
          productId,
          warehouseId: warehouseId || null,
          type,
          quantity,
          batchNo,
          workOrderNo,
          reference,
          notes,
          userId: currentUserId,
        },
        include: {
          product: { select: { name: true, sku: true } },
          warehouse: { select: { name: true } },
        },
      });
    });

    res.status(201).json(movement);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal memproses mutasi stok' });
  }
};

export const createStockAdjustment = async (req: Request, res: Response) => {
  try {
    const parseResult = stockAdjustmentSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.errors[0].message });
    }

    const { productId, warehouseId, newStock, reason } = parseResult.data;

    let targetUserId = req.user?.id;
    if (!targetUserId) {
      // Dapatkan user pertama yang aktif jika dipanggil tanpa header auth
      const sysUser = await prisma.user.findFirst({ where: { isActive: true } });
      if (!sysUser) {
        return res.status(401).json({ error: 'Tidak ada pengguna terdaftar untuk audit stock opname.' });
      }
      targetUserId = sysUser.id;
    }

    const adjustment = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
      });

      if (!product || product.isArchived) {
        throw new Error('Produk tidak ditemukan atau telah diarsipkan');
      }

      const difference = newStock - product.stock;

      // Update aggregate product stock
      await tx.product.update({
        where: { id: productId },
        data: { stock: newStock },
      });

      // Update warehouse stock jika ditentukan
      if (warehouseId) {
        await tx.warehouseStock.upsert({
          where: { productId_warehouseId: { productId, warehouseId } },
          update: { stock: newStock },
          create: { productId, warehouseId, stock: newStock },
        });
      }

      // Catat record audit stock adjustment
      const adj = await tx.stockAdjustment.create({
        data: {
          productId,
          userId: targetUserId,
          oldStock: product.stock,
          newStock,
          difference,
          reason,
        },
        include: {
          product: { select: { name: true, sku: true } },
          user: { select: { name: true, email: true } },
        },
      });

      // Catat juga ke log mutasi stok umum
      await tx.stockMovement.create({
        data: {
          productId,
          warehouseId: warehouseId || null,
          type: 'ADJUSTMENT',
          quantity: Math.abs(difference),
          notes: `Stock Opname: ${reason} (Selisih: ${difference > 0 ? '+' : ''}${difference})`,
          userId: targetUserId,
        },
      });

      return adj;
    });

    res.status(201).json(adjustment);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal memproses penyesuaian stok' });
  }
};

export const getStockAdjustments = async (req: Request, res: Response) => {
  try {
    const adjustments = await prisma.stockAdjustment.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json(adjustments);
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat riwayat stock opname' });
  }
};
