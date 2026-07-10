import Report from '../models/report.js';

export const createReport = async (req, res) => {
  try {
    const report = await Report.create({
      reporterId: String(req.userId),
      targetType: req.body.targetType,
      targetId: req.body.targetId,
      reason: req.body.reason,
      details: req.body.details || '',
    });

    res.status(201).json(report);
  } catch (error) {
    res.status(400).json({ message: 'Unable to create report' });
  }
};
