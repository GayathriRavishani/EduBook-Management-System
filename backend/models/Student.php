<?php
/**
 * Student Model
 * Handles student-related database operations
 */

class Student {
    private $conn;
    private $table_name = "students";

    public $id;
    public $name;
    public $grade;
    public $gender;
    public $age;
    public $email;
    public $total_marks;
    public $created_at;
    public $updated_at;

    public function __construct($db) {
        $this->conn = $db;
    }

    /**
     * Create a new student
     */
    public function create() {
        $query = "INSERT INTO " . $this->table_name . " 
                  SET name=:name, grade=:grade, gender=:gender, age=:age, email=:email, total_marks=:total_marks";

        $stmt = $this->conn->prepare($query);

        // Sanitize inputs
        $this->name = htmlspecialchars(strip_tags($this->name));
        $this->grade = htmlspecialchars(strip_tags($this->grade));
        $this->gender = htmlspecialchars(strip_tags($this->gender));
        $this->age = intval($this->age);
        $this->email = htmlspecialchars(strip_tags($this->email));
        $this->total_marks = intval($this->total_marks ?? 0);

        // Bind values
        $stmt->bindParam(":name", $this->name);
        $stmt->bindParam(":grade", $this->grade);
        $stmt->bindParam(":gender", $this->gender);
        $stmt->bindParam(":age", $this->age);
        $stmt->bindParam(":email", $this->email);
        $stmt->bindParam(":total_marks", $this->total_marks);

        if($stmt->execute()) {
            $this->id = $this->conn->lastInsertId();
            return true;
        }

        return false;
    }

    /**
     * Get all students
     */
    public function getAll() {
        $query = "SELECT * FROM " . $this->table_name . " ORDER BY name ASC";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Get students by grade
     */
    public function getByGrade($grade) {
        $query = "SELECT * FROM " . $this->table_name . " WHERE grade = :grade ORDER BY name ASC";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":grade", $grade);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Get student by ID
     */
    public function getById($id) {
        $query = "SELECT * FROM " . $this->table_name . " WHERE id = :id LIMIT 1";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":id", $id);
        $stmt->execute();

        if($stmt->rowCount() > 0) {
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            $this->id = $row['id'];
            $this->name = $row['name'];
            $this->grade = $row['grade'];
            $this->gender = $row['gender'];
            $this->age = $row['age'];
            $this->email = $row['email'];
            $this->total_marks = $row['total_marks'];
            $this->created_at = $row['created_at'];
            $this->updated_at = $row['updated_at'];
            return true;
        }

        return false;
    }

    /**
     * Update student
     */
    public function update() {
        $query = "UPDATE " . $this->table_name . " 
                  SET name = :name, grade = :grade, gender = :gender, age = :age, email = :email 
                  WHERE id = :id";

        $stmt = $this->conn->prepare($query);

        // Sanitize
        $this->name = htmlspecialchars(strip_tags($this->name));
        $this->grade = htmlspecialchars(strip_tags($this->grade));
        $this->gender = htmlspecialchars(strip_tags($this->gender));
        $this->age = intval($this->age);
        $this->email = htmlspecialchars(strip_tags($this->email));
        $this->id = intval($this->id);

        // Bind
        $stmt->bindParam(':name', $this->name);
        $stmt->bindParam(':grade', $this->grade);
        $stmt->bindParam(':gender', $this->gender);
        $stmt->bindParam(':age', $this->age);
        $stmt->bindParam(':email', $this->email);
        $stmt->bindParam(':id', $this->id);

        return $stmt->execute();
    }

    /**
     * Delete student
     */
    public function delete($id) {
        $query = "DELETE FROM " . $this->table_name . " WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":id", $id);

        return $stmt->execute();
    }

    /**
     * Check if email exists
     */
    public function emailExists($email, $exclude_id = null) {
        $query = "SELECT id FROM " . $this->table_name . " WHERE email = :email";
        
        if ($exclude_id) {
            $query .= " AND id != :exclude_id";
        }
        
        $query .= " LIMIT 1";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":email", $email);
        
        if ($exclude_id) {
            $stmt->bindParam(":exclude_id", $exclude_id);
        }
        
        $stmt->execute();

        return $stmt->rowCount() > 0;
    }

    /**
     * Update student's grade
     */
    public function updateGrade($student_id, $new_grade) {
        $query = "UPDATE " . $this->table_name . " SET grade = :grade WHERE id = :id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":grade", $new_grade);
        $stmt->bindParam(":id", $student_id);

        return $stmt->execute();
    }

    /**
     * Calculate and update total marks for a student
     */
    public function updateTotalMarks($student_id) {
        // Get all marks for this student
        $query = "SELECT SUM(marks) as total FROM marks WHERE student_id = :student_id";
        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":student_id", $student_id);
        $stmt->execute();
        
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        $total_marks = $result['total'] ?? 0;

        // Update student's total marks
        $update_query = "UPDATE " . $this->table_name . " SET total_marks = :total_marks WHERE id = :id";
        $update_stmt = $this->conn->prepare($update_query);
        $update_stmt->bindParam(":total_marks", $total_marks);
        $update_stmt->bindParam(":id", $student_id);

        return $update_stmt->execute();
    }

    /**
     * Get students with their rankings based on total marks
     */
    public function getStudentsWithRanking() {
        $query = "SELECT *, 
                  RANK() OVER (ORDER BY total_marks DESC) as ranking 
                  FROM " . $this->table_name . " 
                  ORDER BY total_marks DESC, name ASC";
        
        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Get student statistics by gender
     */
    public function getGenderStatistics() {
        $query = "SELECT gender, COUNT(*) as count FROM " . $this->table_name . " GROUP BY gender";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Get student statistics by grade
     */
    public function getGradeStatistics() {
        $query = "SELECT grade, COUNT(*) as count FROM " . $this->table_name . " GROUP BY grade ORDER BY grade";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Search students
     */
    public function search($keyword) {
        $query = "SELECT * FROM " . $this->table_name . " 
                  WHERE name LIKE :keyword 
                  OR email LIKE :keyword 
                  OR grade LIKE :keyword 
                  ORDER BY name ASC";
        
        $stmt = $this->conn->prepare($query);
        $search_term = "%{$keyword}%";
        $stmt->bindParam(":keyword", $search_term);
        $stmt->execute();

        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
?>
