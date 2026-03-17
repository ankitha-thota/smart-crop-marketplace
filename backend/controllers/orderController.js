const Order = require('../models/Order');
const Crop = require('../models/Crop');

exports.placeOrder = async (req, res) => {
    try {
        const { cropId, quantity, deliveryAddress } = req.body;
        
        const crop = await Crop.findById(cropId);
        if (!crop) return res.status(404).json({ success: false, error: 'Crop not found' });
        
        if (crop.quantity < quantity) {
            return res.status(400).json({ success: false, error: 'Not enough quantity available' });
        }
        
        const totalPrice = crop.price * quantity;
        
        const order = await Order.create({
            buyer: req.user.id,
            farmer: crop.farmer,
            crop: cropId,
            quantity,
            totalPrice,
            deliveryAddress,
            status: 'pending',
            paymentStatus: 'pending',
            trackingInfo: { estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) } // +5 days
        });

        // Reduce crop quantity
        crop.quantity -= quantity;
        if (crop.quantity === 0) crop.status = 'sold_out';
        await crop.save();

        res.status(201).json({ success: true, data: order });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
};

exports.getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({ buyer: req.user.id })
            .populate('crop', 'name images unit price')
            .populate('farmer', 'name phone');
        res.status(200).json({ success: true, count: orders.length, data: orders });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
};

exports.getFarmerOrders = async (req, res) => {
    try {
        const orders = await Order.find({ farmer: req.user.id })
            .populate('crop', 'name unit')
            .populate('buyer', 'name phone location');
        res.status(200).json({ success: true, count: orders.length, data: orders });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
};

exports.getOrderById = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('crop', 'name images')
            .populate('farmer', 'name phone location')
            .populate('buyer', 'name phone');
            
        if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
        res.status(200).json({ success: true, data: order });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
};

// Module 6: Logistics
exports.updateOrderStatus = async (req, res) => {
    try {
        const { status, locationUpdate } = req.body;
        const order = await Order.findById(req.params.id);
        
        if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
        
        // Ensure farmer is updating status
        if (req.user.role === 'farmer' && order.farmer.toString() !== req.user.id) {
            return res.status(401).json({ success: false, error: 'Not authorized' });
        }
        
        if (status) order.status = status;
        
        if (locationUpdate) {
            order.trackingInfo.updates.push({
                status: status || order.status,
                location: locationUpdate
            });
        }
        
        await order.save();
        res.status(200).json({ success: true, data: order });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
};
