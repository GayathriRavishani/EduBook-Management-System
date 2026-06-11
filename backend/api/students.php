<?php

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/database.php';
require_once '../models/Student.php';

$database = new Database();
$db = $database->getConnection();

$student = new Student($db);

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        switch ($action) {
            case 'list':
                $students = $student->getAll();
                sendResponse(200, true, 'Students fetched', [ 'students' => $students ]);
                break;
            case 'get':
                $id = intval($_GET['id'] ?? 0);
                if ($id && $student->getById($id)) {
                    sendResponse(200, true, 'Student fetched', [
                        'student' => [
                            'id' => $student->id,
                            'name' => $student->name,
                            'grade' => $student->grade,
                            'gender' => $student->gender,
                            'age' => $student->age,
                            'email' => $student->email,
                            'total_marks' => $student->total_marks,
                            'created_at' => $student->created_at,
                            'updated_at' => $student->updated_at,
                        ]
                    ]);
                } else {
                    sendResponse(404, false, 'Student not found');
                }
                break;
            case 'search':
                $keyword = trim($_GET['q'] ?? '');
                $results = $keyword === '' ? $student->getAll() : $student->search($keyword);
                sendResponse(200, true, 'Students fetched', [ 'students' => $results ]);
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        switch ($action) {
            case 'create':
                if (empty($data['name']) || empty($data['grade']) || empty($data['gender']) || empty($data['age']) || empty($data['email'])) {
                    sendResponse(400, false, 'Missing required fields');
                }
                if ($student->emailExists($data['email'])) {
                    sendResponse(409, false, 'Email already exists');
                }
                $student->name = $data['name'];
                $student->grade = $data['grade'];
                $student->gender = $data['gender'];
                $student->age = intval($data['age']);
                $student->email = $data['email'];
                $student->total_marks = 0;
                if ($student->create()) {
                    sendResponse(201, true, 'Student created', [ 'id' => $student->id ]);
                } else {
                    sendResponse(500, false, 'Failed to create student');
                }
                break;
            case 'update':
                if (empty($data['id'])) {
                    sendResponse(400, false, 'ID is required');
                }
                // Unique email check
                if (!empty($data['email']) && $student->emailExists($data['email'], $data['id'])) {
                    sendResponse(409, false, 'Email already exists');
                }
                $student->id = intval($data['id']);
                $student->name = $data['name'] ?? '';
                $student->grade = $data['grade'] ?? '';
                $student->gender = $data['gender'] ?? '';
                $student->age = isset($data['age']) ? intval($data['age']) : 0;
                $student->email = $data['email'] ?? '';
                if ($student->update()) {
                    sendResponse(200, true, 'Student updated');
                } else {
                    sendResponse(500, false, 'Failed to update student');
                }
                break;
            case 'delete':
                $id = intval($data['id'] ?? 0);
                if (!$id) sendResponse(400, false, 'ID is required');
                if ($student->delete($id)) {
                    sendResponse(200, true, 'Student deleted');
                } else {
                    sendResponse(500, false, 'Failed to delete student');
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
    $response = [
        'success' => $success,
        'message' => $message,
    ];
    if ($data !== null) $response['data'] = $data;
    echo json_encode($response);
    exit;
}

?>


