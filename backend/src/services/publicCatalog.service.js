// Strict public projection. The master record's internal code, ID and timestamps
// are intentionally not part of the public catalog.
async function listPublicServices(Service) {
  const rows = await Service.findAll({
    where: { isActive: true },
    attributes: ['serviceName', 'price'],
    order: [['serviceName', 'ASC']],
    raw: true,
  });
  return rows.map(row => {
    const serviceName = row.serviceName;
    const price = String(row.price);
    if (typeof serviceName !== 'string' || !serviceName.trim() ||
        !/^\d{1,13}(\.\d{1,2})?$/.test(price)) {
      throw new Error('Invalid master service data');
    }
    return { serviceName, price };
  });
}

module.exports = { listPublicServices };
