import prisma from '../prisma';

async function resetTransactions() {
  console.log('🔄 Memulai proses reset semua data transaksi...');

  try {
    const counts = {
      stockMovement: await prisma.stockMovement.count(),
      stockAdjustment: await prisma.stockAdjustment.count(),
      salesOrderItem: await prisma.salesOrderItem.count(),
      salesOrder: await prisma.salesOrder.count(),
      warehouseStock: await prisma.warehouseStock.count(),
      product: await prisma.product.count(),
    };

    console.log('📊 Status data sebelum reset:', counts);

    // Hapus semua data transaksi berurutan berdasarkan relasi foreign key
    const deletedSalesItems = await prisma.salesOrderItem.deleteMany({});
    console.log(`✅ SalesOrderItem dihapus: ${deletedSalesItems.count} baris`);

    const deletedSalesOrders = await prisma.salesOrder.deleteMany({});
    console.log(`✅ SalesOrder dihapus: ${deletedSalesOrders.count} baris`);

    const deletedStockMovements = await prisma.stockMovement.deleteMany({});
    console.log(`✅ StockMovement dihapus: ${deletedStockMovements.count} baris`);

    const deletedStockAdjustments = await prisma.stockAdjustment.deleteMany({});
    console.log(`✅ StockAdjustment dihapus: ${deletedStockAdjustments.count} baris`);

    const deletedWarehouseStock = await prisma.warehouseStock.deleteMany({});
    console.log(`✅ WarehouseStock direset: ${deletedWarehouseStock.count} baris`);

    // Reset saldo stok semua produk aktif ke 0
    const resetProducts = await prisma.product.updateMany({
      data: {
        stock: 0,
      },
    });
    console.log(`✅ Saldo stok produk direset ke 0 untuk ${resetProducts.count} produk.`);

    console.log('🎉 Reset transaksi selesai dengan sukses. Data master (Katalog Produk, Kategori, Gudang, Satuan, User) tetap aman.');
  } catch (error) {
    console.error('❌ Gagal mereset transaksi:', error);
  } finally {
    await prisma.$disconnect();
  }
}

resetTransactions();
