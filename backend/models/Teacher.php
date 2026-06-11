<?php
/**
 * Teacher Model
 * Handles teacher-related database operations
 */

class Teacher {
    private $conn;
    private $table_name = "teachers";

    public $id;
    public $full_name;
    public $email;
    public $password;
    public $approved;
    public $created_at;
    public $updated_at;

    public function __construct($db) {
        $this->conn = $db;
    }

    /**
     * Create a new teacher
     */
    public function create() {
        $query = "INSERT INTO " . $this->table_name . " 
                  SET full_name=:full_name, email=:email, password=:password, approved=:approved";

        $stmt = $this->conn->prepare($query);

        // Sanitize inputs
        $this->full_name = htmlspecialchars(strip_tags($this->full_name));
        $this->email = htmlspecialchars(strip_tags($this->email));
        $this->password = password_hash($this->password, PASSWORD_DEFAULT);
        $this->approved = false; // New teachers need admin approval

        // Bind values
        $stmt->bindParam(":full_name", $this->full_name);
        $stmt->bindParam(":email", $this->email);
        $stmt->bindParam(":password", $this->password);
        $stmt->bindParam(":approved", $this->approved, PDO::PARAM_BOOL);

        if($stmt->execute()) {
            $this->id = $this->conn->lastInsertId();
            return true;
        }

        return false;
    }

    /**
     * Login teacher
     */
    public function login($email, $password) {
        $query = "SELECT id, full_name, email, password, approved 
                  FROM " . $this->table_name . " 
                  WHERE email = :email LIMIT 1";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":email", $email);
        $stmt->execute();

        if($stmt->rowCount() > 0) {
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if(password_verify($password, $row['password'])) {
                if($row['approved']) {
                    $this->id = $row['id'];
                    $this->full_name = $row['full_name'];
                    $this->email = $row['email'];
                    $this->approved = $row['approved'];
                    return true;
                } else {
                    return "pending_approval";
                }
            }
        }

        return false;
    }

    /**
     * Check if email exists
     */
    public function emailExists($email) {
        $query = "SELECT id FROM " . $this->table_name . " WHERE email = :email LIMIT 1";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":email", $email);
        $stmt->execute();

        return $stmt->rowCount() > 0;
    }

    /**
     * Get all teachers (for admin)
     */
    public function getAll() {
        $query = "SELECT id, full_name, email, approved, created_at 
                  FROM " . $this->table_name . " 
                  ORDER BY created_at DESC";

        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Get pending teachers (for admin approval)
     */
    public function getPending() {
        $query = "SELECT id, full_name, email, created_at 
                  FROM " . $this->table_name . " 
                  WHERE approved = false 
                  ORDER BY created_at DESC";

        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Approve teacher
     */
    public function approve($teacher_id) {
        $query = "UPDATE " . $this->table_name . " 
                  SET approved = true 
                  WHERE id = :id";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":id", $teacher_id);

        return $stmt->execute();
    }

    /**
     * Reject/Delete teacher
     */
    public function reject($teacher_id) {
        $query = "DELETE FROM " . $this->table_name . " WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":id", $teacher_id);

        return $stmt->execute();
    }

    /**
     * Get teacher by ID
     */
    public function getById($id) {
        $query = "SELECT id, full_name, email, approved, created_at 
                  FROM " . $this->table_name . " 
                  WHERE id = :id LIMIT 1";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":id", $id);
        $stmt->execute();

        if($stmt->rowCount() > 0) {
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            $this->id = $row['id'];
            $this->full_name = $row['full_name'];
            $this->email = $row['email'];
            $this->approved = $row['approved'];
            $this->created_at = $row['created_at'];
            return true;
        }

        return false;
    }

    /**
     * Update teacher profile
     */
    public function update() {
        $query = "UPDATE " . $this->table_name . " 
                  SET full_name = :full_name, email = :email 
                  WHERE id = :id";

        $stmt = $this->conn->prepare($query);

        // Sanitize
        $this->full_name = htmlspecialchars(strip_tags($this->full_name));
        $this->email = htmlspecialchars(strip_tags($this->email));
        $this->id = htmlspecialchars(strip_tags($this->id));

        // Bind
        $stmt->bindParam(':full_name', $this->full_name);
        $stmt->bindParam(':email', $this->email);
        $stmt->bindParam(':id', $this->id);

        return $stmt->execute();
    }

    /**
     * Change password
     */
    public function changePassword($new_password) {
        $query = "UPDATE " . $this->table_name . " 
                  SET password = :password 
                  WHERE id = :id";

        $stmt = $this->conn->prepare($query);

        $hashed_password = password_hash($new_password, PASSWORD_DEFAULT);

        $stmt->bindParam(':password', $hashed_password);
        $stmt->bindParam(':id', $this->id);

        return $stmt->execute();
    }
}
?>
