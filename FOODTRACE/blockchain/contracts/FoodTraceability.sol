// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title FoodTraceability
/// @notice Ghi nhận nguồn gốc lô thực phẩm, quan hệ nguyên liệu (DAG),
///         giao dịch xuất/nhận hàng và kiểm soát tồn kho theo từng lô.
///         Số lượng được lưu dưới dạng số nguyên với 3 chữ số thập phân (x1000).
contract FoodTraceability {
    enum BatchKind { PRODUCTION, PROCESSED }
    enum ShipmentStatus { NONE, PENDING, ACCEPTED, REJECTED }

    struct Enterprise {
        string code;
        bool registered;
        bool active;
        bool canProduce;
    }

    struct Batch {
        string batchId;
        address creator;
        BatchKind kind;
        uint256 quantity;
        bytes32 dataHash;
        uint256 createdAt;
        bool exists;
        bool recalled;
    }

    struct Input {
        string batchId;
        uint256 quantity;
    }

    struct Shipment {
        string shipmentId;
        address from;
        address to;
        ShipmentStatus status;
        bytes32 dataHash;
        bytes32 receiptHash;
        uint256 createdAt;
        uint256 closedAt;
    }

    struct ShipmentItem {
        string batchId;
        uint256 quantity;
        uint256 received;
    }

    address public immutable admin;

    mapping(address => Enterprise) private enterprises;
    mapping(bytes32 => Batch) private batches;
    mapping(bytes32 => Input[]) private batchInputs;
    mapping(bytes32 => string[]) private batchOutputs;
    mapping(bytes32 => mapping(address => uint256)) private balances;
    mapping(bytes32 => Shipment) private shipments;
    mapping(bytes32 => ShipmentItem[]) private shipmentItems;
    mapping(bytes32 => bytes32) private eventHashes;

    uint256 public batchCount;
    uint256 public shipmentCount;

    event EnterpriseRegistered(address indexed enterprise, string code, uint256 timestamp);
    event EnterpriseStatusChanged(address indexed enterprise, bool active, uint256 timestamp);
    event BatchProduced(bytes32 indexed batchKey, string batchId, address indexed enterprise, uint256 quantity, bytes32 dataHash, uint256 timestamp);
    event BatchCreated(bytes32 indexed batchKey, string batchId, address indexed enterprise, uint256 quantity, bytes32 dataHash, uint256 timestamp);
    event InputLinked(bytes32 indexed outputKey, bytes32 indexed inputKey, string outputBatchId, string inputBatchId, uint256 quantity);
    event ShipmentCreated(bytes32 indexed shipmentKey, string shipmentId, address indexed from, address indexed to, bytes32 dataHash, uint256 timestamp);
    event ShipmentReceived(bytes32 indexed shipmentKey, string shipmentId, address indexed receiver, bool hasDiscrepancy, bytes32 receiptHash, uint256 timestamp);
    event ShipmentRejected(bytes32 indexed shipmentKey, string shipmentId, address indexed receiver, bytes32 receiptHash, uint256 timestamp);
    event BatchRecalled(bytes32 indexed batchKey, string batchId, address indexed by, bytes32 dataHash, uint256 timestamp);
    event AdjustmentRecorded(bytes32 indexed batchKey, string batchId, address indexed by, bytes32 dataHash, uint256 timestamp);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Chi quan tri vien");
        _;
    }

    modifier onlyEnterprise() {
        require(enterprises[msg.sender].registered && enterprises[msg.sender].active, "Doanh nghiep khong hop le");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function keyOf(string memory id) public pure returns (bytes32) {
        return keccak256(bytes(id));
    }

    // ---------------------------------------------------------------- Doanh nghiệp

    function registerEnterprise(address enterprise, string calldata code, bool canProduce, uint256 timestamp) external onlyAdmin {
        require(enterprise != address(0), "Dia chi khong hop le");
        require(!enterprises[enterprise].registered, "Doanh nghiep da ton tai");
        enterprises[enterprise] = Enterprise(code, true, true, canProduce);
        emit EnterpriseRegistered(enterprise, code, timestamp);
    }

    function setEnterpriseStatus(address enterprise, bool active, bool canProduce, uint256 timestamp) external onlyAdmin {
        Enterprise storage e = enterprises[enterprise];
        require(e.registered, "Doanh nghiep khong ton tai");
        e.active = active;
        e.canProduce = canProduce;
        emit EnterpriseStatusChanged(enterprise, active, timestamp);
    }

    function getEnterprise(address enterprise) external view returns (Enterprise memory) {
        return enterprises[enterprise];
    }

    // ---------------------------------------------------------------- Lô hàng

    function createProductionBatch(string calldata batchId, uint256 quantity, bytes32 dataHash, uint256 timestamp) external onlyEnterprise {
        require(enterprises[msg.sender].canProduce, "Khong co quyen san xuat ban dau");
        bytes32 key = _newBatch(batchId, BatchKind.PRODUCTION, quantity, dataHash, timestamp);
        emit BatchProduced(key, batchId, msg.sender, quantity, dataHash, timestamp);
    }

    function createProcessedBatch(
        string calldata batchId,
        uint256 quantity,
        string[] calldata inputIds,
        uint256[] calldata inputQuantities,
        bytes32 dataHash,
        uint256 timestamp
    ) external onlyEnterprise {
        require(inputIds.length > 0, "Can it nhat mot nguyen lieu");
        require(inputIds.length == inputQuantities.length, "Du lieu nguyen lieu khong khop");

        bytes32 key = _newBatch(batchId, BatchKind.PROCESSED, quantity, dataHash, timestamp);

        for (uint256 i = 0; i < inputIds.length; i++) {
            bytes32 inKey = keyOf(inputIds[i]);
            require(inKey != key, "Lo hang khong the tu lam nguyen lieu");
            Batch storage input = batches[inKey];
            require(input.exists, "Lo nguyen lieu khong ton tai");
            require(!input.recalled, "Lo nguyen lieu da bi thu hoi");
            uint256 used = inputQuantities[i];
            require(used > 0, "So luong nguyen lieu phai lon hon 0");
            require(balances[inKey][msg.sender] >= used, "Khong du ton kho nguyen lieu");

            balances[inKey][msg.sender] -= used;
            batchInputs[key].push(Input(inputIds[i], used));
            batchOutputs[inKey].push(batchId);
            emit InputLinked(key, inKey, batchId, inputIds[i], used);
        }

        emit BatchCreated(key, batchId, msg.sender, quantity, dataHash, timestamp);
    }

    function _newBatch(string calldata batchId, BatchKind kind, uint256 quantity, bytes32 dataHash, uint256 timestamp) private returns (bytes32 key) {
        require(bytes(batchId).length > 0, "Ma lo khong hop le");
        require(quantity > 0, "So luong phai lon hon 0");
        require(dataHash != bytes32(0), "Thieu hash du lieu");
        key = keyOf(batchId);
        require(!batches[key].exists, "Ma lo da ton tai");
        batches[key] = Batch(batchId, msg.sender, kind, quantity, dataHash, timestamp, true, false);
        balances[key][msg.sender] = quantity;
        batchCount++;
    }

    // ---------------------------------------------------------------- Xuất / nhận hàng

    function recordShipment(
        string calldata shipmentId,
        address to,
        string[] calldata batchIds,
        uint256[] calldata quantities,
        bytes32 dataHash,
        uint256 timestamp
    ) external onlyEnterprise {
        require(to != msg.sender, "Khong the xuat cho chinh minh");
        require(enterprises[to].registered && enterprises[to].active, "Ben nhan khong hop le");
        require(batchIds.length > 0 && batchIds.length == quantities.length, "Du lieu xuat hang khong hop le");
        bytes32 sKey = keyOf(shipmentId);
        require(shipments[sKey].status == ShipmentStatus.NONE, "Ma phieu xuat da ton tai");

        for (uint256 i = 0; i < batchIds.length; i++) {
            bytes32 bKey = keyOf(batchIds[i]);
            require(batches[bKey].exists, "Lo hang khong ton tai");
            require(!batches[bKey].recalled, "Lo hang da bi thu hoi");
            uint256 q = quantities[i];
            require(q > 0, "So luong xuat phai lon hon 0");
            require(balances[bKey][msg.sender] >= q, "Khong du ton kho de xuat");
            balances[bKey][msg.sender] -= q;
            shipmentItems[sKey].push(ShipmentItem(batchIds[i], q, 0));
        }

        shipments[sKey] = Shipment(shipmentId, msg.sender, to, ShipmentStatus.PENDING, dataHash, bytes32(0), timestamp, 0);
        shipmentCount++;
        emit ShipmentCreated(sKey, shipmentId, msg.sender, to, dataHash, timestamp);
    }

    function confirmReceipt(string calldata shipmentId, uint256[] calldata receivedQuantities, bytes32 receiptHash, uint256 timestamp) external onlyEnterprise {
        bytes32 sKey = keyOf(shipmentId);
        Shipment storage s = shipments[sKey];
        require(s.status == ShipmentStatus.PENDING, "Phieu khong o trang thai cho nhan");
        require(s.to == msg.sender, "Chi ben nhan duoc xac nhan");
        ShipmentItem[] storage items = shipmentItems[sKey];
        require(receivedQuantities.length == items.length, "So luong nhan khong khop");

        bool discrepancy = false;
        for (uint256 i = 0; i < items.length; i++) {
            ShipmentItem storage item = items[i];
            bytes32 bKey = keyOf(item.batchId);
            require(!batches[bKey].recalled, "Lo hang da bi thu hoi");
            uint256 r = receivedQuantities[i];
            require(r > 0 && r <= item.quantity, "So luong thuc nhan khong hop le");
            if (r < item.quantity) discrepancy = true;
            item.received = r;
            balances[bKey][msg.sender] += r;
        }

        s.status = ShipmentStatus.ACCEPTED;
        s.receiptHash = receiptHash;
        s.closedAt = timestamp;
        emit ShipmentReceived(sKey, shipmentId, msg.sender, discrepancy, receiptHash, timestamp);
    }

    function rejectShipment(string calldata shipmentId, bytes32 receiptHash, uint256 timestamp) external onlyEnterprise {
        bytes32 sKey = keyOf(shipmentId);
        Shipment storage s = shipments[sKey];
        require(s.status == ShipmentStatus.PENDING, "Phieu khong o trang thai cho nhan");
        require(s.to == msg.sender, "Chi ben nhan duoc tu choi");
        ShipmentItem[] storage items = shipmentItems[sKey];
        for (uint256 i = 0; i < items.length; i++) {
            balances[keyOf(items[i].batchId)][s.from] += items[i].quantity;
        }
        s.status = ShipmentStatus.REJECTED;
        s.receiptHash = receiptHash;
        s.closedAt = timestamp;
        emit ShipmentRejected(sKey, shipmentId, msg.sender, receiptHash, timestamp);
    }

    // ---------------------------------------------------------------- Thu hồi / điều chỉnh

    function recallBatch(string calldata eventId, string calldata batchId, bytes32 dataHash, uint256 timestamp) external {
        bytes32 key = keyOf(batchId);
        Batch storage b = batches[key];
        require(b.exists, "Lo hang khong ton tai");
        require(msg.sender == admin || (msg.sender == b.creator && enterprises[msg.sender].active), "Khong co quyen thu hoi");
        require(!b.recalled, "Lo hang da bi thu hoi");
        _recordEvent(eventId, dataHash);
        b.recalled = true;
        emit BatchRecalled(key, batchId, msg.sender, dataHash, timestamp);
    }

    function recordAdjustment(string calldata eventId, string calldata batchId, bytes32 dataHash, uint256 timestamp) external onlyEnterprise {
        bytes32 key = keyOf(batchId);
        require(batches[key].exists, "Lo hang khong ton tai");
        require(batches[key].creator == msg.sender, "Chi don vi tao lo duoc dieu chinh");
        _recordEvent(eventId, dataHash);
        emit AdjustmentRecorded(key, batchId, msg.sender, dataHash, timestamp);
    }

    function _recordEvent(string calldata eventId, bytes32 dataHash) private {
        bytes32 eKey = keyOf(eventId);
        require(eventHashes[eKey] == bytes32(0), "Su kien da ton tai");
        require(dataHash != bytes32(0), "Thieu hash du lieu");
        eventHashes[eKey] = dataHash;
    }

    // ---------------------------------------------------------------- Truy vấn

    function getBatchInfo(string calldata batchId) external view returns (Batch memory) {
        return batches[keyOf(batchId)];
    }

    function getBatchInputs(string calldata batchId) external view returns (Input[] memory) {
        return batchInputs[keyOf(batchId)];
    }

    function getBatchOutputs(string calldata batchId) external view returns (string[] memory) {
        return batchOutputs[keyOf(batchId)];
    }

    function getBalance(string calldata batchId, address holder) external view returns (uint256) {
        return balances[keyOf(batchId)][holder];
    }

    function getShipment(string calldata shipmentId) external view returns (Shipment memory) {
        return shipments[keyOf(shipmentId)];
    }

    function getShipmentItems(string calldata shipmentId) external view returns (ShipmentItem[] memory) {
        return shipmentItems[keyOf(shipmentId)];
    }

    function getEventHash(string calldata eventId) external view returns (bytes32) {
        return eventHashes[keyOf(eventId)];
    }

    function verifyBatchHash(string calldata batchId, bytes32 dataHash) external view returns (bool) {
        Batch storage b = batches[keyOf(batchId)];
        return b.exists && b.dataHash == dataHash;
    }

    function verifyShipmentHash(string calldata shipmentId, bytes32 dataHash) external view returns (bool) {
        Shipment storage s = shipments[keyOf(shipmentId)];
        return s.status != ShipmentStatus.NONE && s.dataHash == dataHash;
    }

    function verifyEventHash(string calldata eventId, bytes32 dataHash) external view returns (bool) {
        bytes32 stored = eventHashes[keyOf(eventId)];
        return stored != bytes32(0) && stored == dataHash;
    }
}
