// Strict public projection. The master record's internal code, ID and timestamps
// are intentionally not part of the public catalog.
async function listPublicServices(Service) {
  const rows = await Service.findAll({
    where: { isActive: true },
    attributes: ['serviceName', 'price', 'priceMax'],
    order: [['serviceName', 'ASC']],
    raw: true,
  });
  return rows.map(row => {
    const serviceName = row.serviceName;
    const price = String(row.price), priceMax = String(row.priceMax ?? row.price);
    if (typeof serviceName !== 'string' || !serviceName.trim() ||
        !/^\d{1,13}(\.\d{1,2})?$/.test(price) || !/^\d{1,13}(\.\d{1,2})?$/.test(priceMax) || Number(priceMax)<Number(price)) {
      throw new Error('Invalid master service data');
    }
    return { serviceName, price, priceMax };
  });
}

module.exports = { listPublicServices };

// Rank by actual completed service quantity across the entire stored history.
// Only public master names and current prices leave this function.
async function listFeaturedServices(sequelize) {
  const rows = await sequelize.query(
    `SELECT s.service_name AS serviceName, s.price AS price, s.price_max AS priceMax
      FROM services s
      INNER JOIN transaction_details d ON d.service_id=s.id
      INNER JOIN transactions t ON t.id=d.transaction_id AND t.status='completed'
      WHERE s.is_active=1
      GROUP BY s.id, s.service_name, s.price, s.price_max
      ORDER BY SUM(d.quantity) DESC, COUNT(DISTINCT t.id) DESC, s.id ASC
      LIMIT 2`,
    {type: 'SELECT'}
  );
  return rows.map(row => {
    const serviceName=row.serviceName, price=String(row.price), priceMax=String(row.priceMax ?? row.price);
    if(typeof serviceName!=='string'||!serviceName.trim()||!/^\d{1,13}(\.\d{1,2})?$/.test(price)||!/^\d{1,13}(\.\d{1,2})?$/.test(priceMax)||Number(priceMax)<Number(price))
      throw new Error('Invalid master service data');
    return {serviceName,price,priceMax};
  });
}
module.exports.listFeaturedServices=listFeaturedServices;
