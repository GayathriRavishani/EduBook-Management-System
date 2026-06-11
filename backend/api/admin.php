<?php

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/database.php';
require_once '../models/Teacher.php';

$database = new Database();
$db = $database->getConnection();

$teacherModel = new Teacher($db);

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        switch ($action) {
            case 'pending_teachers':
                $pending = $teacherModel->getPending();
                sendResponse(200, true, 'Pending teachers fetched', [ 'teachers' => $pending ]);
                break;
            case 'all_teachers':
                $all = $teacherModel->getAll();
                sendResponse(200, true, 'Teachers fetched', [ 'teachers' => $all ]);
                break;
            case 'stats':
                $stats = buildStats($db);
                sendResponse(200, true, 'Stats fetched', $stats);
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        switch ($action) {
            case 'approve':
                $id = intval($data['id'] ?? 0);
                if (!$id) sendResponse(400, false, 'ID is required');
                if ($teacherModel->approve($id)) sendResponse(200, true, 'Teacher approved');
                sendResponse(500, false, 'Failed to approve teacher');
                break;
            case 'reject':
                $id = intval($data['id'] ?? 0);
                if (!$id) sendResponse(400, false, 'ID is required');
                if ($teacherModel->reject($id)) sendResponse(200, true, 'Teacher rejected');
                sendResponse(500, false, 'Failed to reject teacher');
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    default:
        sendResponse(405, false, 'Method not allowed');
}

function buildStats(PDO $db) {
    $counts = [];
    foreach (['students','subjects','teachers'] as $tbl) {
        $stmt = $db->query("SELECT COUNT(*) AS c FROM $tbl");
        $counts[$tbl] = (int)$stmt->fetch(PDO::FETCH_ASSOC)['c'];
    }
    return [ 'data' => [
        'total_students' => $counts['students'] ?? 0,
        'total_subjects' => $counts['subjects'] ?? 0,
        'total_teachers' => $counts['teachers'] ?? 0,
    ]];
}

function sendResponse($status_code, $success, $message, $data = null) {
    http_response_code($status_code);
    $response = [ 'success' => $success, 'message' => $message ];
    if ($data !== null) $response['data'] = $data;
    echo json_encode($response);
    exit;
}

?>




