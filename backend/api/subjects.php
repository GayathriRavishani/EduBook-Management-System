<?php

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/database.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        switch ($action) {
            case 'list':
                $stmt = $db->prepare("SELECT id, name, description, icon, created_at, updated_at FROM subjects ORDER BY name ASC");
                $stmt->execute();
                $subjects = $stmt->fetchAll(PDO::FETCH_ASSOC);
                sendResponse(200, true, 'Subjects fetched', [ 'subjects' => $subjects ]);
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        switch ($action) {
            case 'create':
                if (empty($data['name'])) sendResponse(400, false, 'Name is required');
                // Enforce unique by name (matches schema uq_subject_name)
                $check = $db->prepare('SELECT id FROM subjects WHERE name = :name');
                $check->execute([':name' => htmlspecialchars(strip_tags($data['name']))]);
                if ($check->rowCount() > 0) {
                    sendResponse(409, false, 'Subject name already exists');
                }
                $stmt = $db->prepare("INSERT INTO subjects (name, description, icon) VALUES (:name, :description, :icon)");
                $stmt->bindValue(':name', htmlspecialchars(strip_tags($data['name'])));
                $stmt->bindValue(':description', $data['description'] ?? null);
                $stmt->bindValue(':icon', $data['icon'] ?? '📖');
                if ($stmt->execute()) {
                    sendResponse(201, true, 'Subject created', [ 'id' => $db->lastInsertId() ]);
                } else {
                    sendResponse(500, false, 'Failed to create subject');
                }
                break;
            case 'update':
                if (empty($data['id']) || empty($data['name'])) sendResponse(400, false, 'ID and name are required');
                $stmt = $db->prepare("UPDATE subjects SET name = :name, description = :description, icon = :icon WHERE id = :id");
                $stmt->bindValue(':id', intval($data['id']));
                $stmt->bindValue(':name', htmlspecialchars(strip_tags($data['name'])));
                $stmt->bindValue(':description', $data['description'] ?? null);
                $stmt->bindValue(':icon', $data['icon'] ?? '📖');
                if ($stmt->execute()) {
                    sendResponse(200, true, 'Subject updated');
                } else {
                    sendResponse(500, false, 'Failed to update subject');
                }
                break;
            case 'delete':
                $id = intval($data['id'] ?? 0);
                if (!$id) sendResponse(400, false, 'ID is required');
                $stmt = $db->prepare("DELETE FROM subjects WHERE id = :id");
                $stmt->bindValue(':id', $id);
                if ($stmt->execute()) {
                    sendResponse(200, true, 'Subject deleted');
                } else {
                    sendResponse(500, false, 'Failed to delete subject');
                }
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    default:
        sendResponse(405, false, 'Method not allowed');
}

function sendResponse($status_code, $success, $message, $data = null) {
    http_response_code($status_code);
    $response = [ 'success' => $success, 'message' => $message ];
    if ($data !== null) $response['data'] = $data;
    echo json_encode($response);
    exit;
}

?>


