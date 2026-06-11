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
                $grade = $_GET['grade'] ?? null;
                $subjectId = isset($_GET['subject_id']) ? intval($_GET['subject_id']) : null;
                $studentId = isset($_GET['student_id']) ? intval($_GET['student_id']) : null;
                $sql = "SELECT e.id, e.student_id, e.subject_id, e.enrolled_at,
                               s.name AS student_name, s.grade AS student_grade,
                               sub.name AS subject_name
                        FROM enrollments e
                        JOIN students s ON s.id = e.student_id
                        JOIN subjects sub ON sub.id = e.subject_id";
                $conds = [];
                $params = [];
                if ($grade !== null && $grade !== '') { $conds[] = 's.grade = :grade'; $params[':grade'] = $grade; }
                if ($subjectId) { $conds[] = 'e.subject_id = :subject_id'; $params[':subject_id'] = $subjectId; }
                if ($studentId) { $conds[] = 'e.student_id = :student_id'; $params[':student_id'] = $studentId; }
                if ($conds) { $sql .= ' WHERE ' . implode(' AND ', $conds); }
                $sql .= ' ORDER BY e.enrolled_at DESC';
                $stmt = $db->prepare($sql);
                foreach ($params as $k => $v) $stmt->bindValue($k, $v);
                $stmt->execute();
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
                sendResponse(200, true, 'Enrollments fetched', [ 'enrollments' => $rows ]);
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        switch ($action) {
            case 'create':
                $studentId = intval($data['student_id'] ?? 0);
                $subjectId = intval($data['subject_id'] ?? 0);
                if (!$studentId || !$subjectId) sendResponse(400, false, 'student_id and subject_id are required');
                
                // Debug: Log the attempt
                error_log("Enrollment attempt: student_id=$studentId, subject_id=$subjectId");
                
                // Check if already enrolled
                $chk = $db->prepare('SELECT id FROM enrollments WHERE student_id = :sid AND subject_id = :subid');
                $chk->execute([':sid' => $studentId, ':subid' => $subjectId]);
                $existingCount = $chk->rowCount();
                
                error_log("Existing enrollments found: $existingCount");
                
                if ($existingCount > 0) {
                    sendResponse(409, false, 'Student is already enrolled in this subject');
                }
                
                // Insert enrollment
                $stmt = $db->prepare('INSERT INTO enrollments (student_id, subject_id) VALUES (:sid, :subid)');
                if ($stmt->execute([':sid' => $studentId, ':subid' => $subjectId])) {
                    $newId = $db->lastInsertId();
                    error_log("Enrollment created successfully with ID: $newId");
                    sendResponse(201, true, 'Student enrolled successfully!', [ 'id' => $newId ]);
                } else {
                    error_log("Failed to create enrollment: " . implode(', ', $stmt->errorInfo()));
                    sendResponse(500, false, 'Failed to create enrollment');
                }
                break;
            case 'delete':
                $id = intval($data['id'] ?? 0);
                if (!$id) sendResponse(400, false, 'ID is required');
                $stmt = $db->prepare('DELETE FROM enrollments WHERE id = :id');
                if ($stmt->execute([':id' => $id])) {
                    sendResponse(200, true, 'Enrollment removed');
                } else {
                    sendResponse(500, false, 'Failed to remove enrollment');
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


