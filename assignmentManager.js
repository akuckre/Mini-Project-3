//Assignment Manager – observer-based assignment tracking.

//Assignment Class
class Assignment {
  constructor(assignmentName) {
    this.assignmentName = assignmentName;
    this.status = 'not started';
    this._grade = null; //private
  }

  //Set grade and update status to Pass or Fail
  setGrade(numericGrade) {
    this._grade = numericGrade;
    //store lowercase internally so status contains 'pass'/'fail'
    if (numericGrade > 50) {
      this.status = 'pass';
    } else {
      this.status = 'fail';
    }
  }

  hasGrade() {
    return this._grade !== null && typeof this._grade === 'number';
  }
}

//Observer class
class Observer {
  //Print notification based on status change
  notify(studentName, assignmentName, status) {
    const normalized =
      typeof status === 'string' ? status.toLowerCase() : status;

    switch (normalized) {
      case 'released':
        console.log(`Observer → ${studentName}, ${assignmentName} has been released.`);
        break;
      case 'working':
        console.log(`Observer → ${studentName} is working on ${assignmentName}.`);
        break;
      case 'submitted':
        console.log(`Observer → ${studentName} has submitted ${assignmentName}.`);
        break;
      case 'pass':
        console.log(`Observer → ${studentName} has passed ${assignmentName}`);
        break;
      case 'fail':
        console.log(`Observer → ${studentName} has failed ${assignmentName}`);
        break;
      case 'final reminder':
        console.log(`Observer → ${studentName}, ${assignmentName} final reminder.`);
        break;
      default:
        //Fallback
        console.log(`Observer → ${studentName}, ${assignmentName} status: ${status}.`);
        break;
    }
  }
}

//Student Class
class Student {
  constructor(fullName, email, observerInstance) {
    this.fullName = fullName;
    this.email = email;
    this.assignmentStatuses = []; //array of Assignment objects
    this.overallGrade = null;
    this._observer = observerInstance;
    this._workTimers = new Map(); //timeout id for startWorking
    this._gradingTimers = new Map(); //timeout id for grading
  }

  setFullName(newName) {
    this.fullName = newName;
  }

  setEmail(newEmail) {
    this.email = newEmail;
  }

  //Helper to find or create an Assignment object for student
  _ensureAssignment(assignmentName) {
    let existing = this.assignmentStatuses.find(
      (asg) => asg.assignmentName === assignmentName
    );
    if (!existing) {
      existing = new Assignment(assignmentName);
      this.assignmentStatuses.push(existing);
    }
    return existing;
  }

  //Helper to update status and notify observer
  _setStatusAndNotify(assignmentObj, newStatus) {
    assignmentObj.status = newStatus;
    if (this._observer) {
      this._observer.notify(this.fullName, assignmentObj.assignmentName, newStatus);
    }
  }

  //updateAssignmentStatus: 
  //If assignment doesn't exist create  with released status
  //If assignment exists and grade is given set grade and status to Pass/Fail.
  updateAssignmentStatus(assignmentName, grade) {
    const assignment = this._ensureAssignment(assignmentName);

    if (typeof grade === 'number') {
      assignment.setGrade(grade);
      this._setStatusAndNotify(assignment, assignment.status);
    } else {
      //No grade, just released
      this._setStatusAndNotify(assignment, 'released');
    }
  }

  //getAssignmentStatus(name):
  //Returns"Hasn't been assigned" if not present, "Pass"/"Fail" if graded
  getAssignmentStatus(assignmentName) {
    const assignment = this.assignmentStatuses.find(
      (asg) => asg.assignmentName === assignmentName
    );
    if (!assignment) {
      return "Hasn't been assigned";
    }

    const normalized = assignment.status.toLowerCase();
    if (normalized === 'pass') return 'Pass';
    if (normalized === 'fail') return 'Fail';

    return assignment.status;
  }

  //startWorking(name)
  //Sets status to working and after 500ms submits assignment, unless a reminder caused earlier submission
  startWorking(assignmentName) {
    const assignment = this._ensureAssignment(assignmentName);
    this._setStatusAndNotify(assignment, 'working');

    //Clear any existing timer for this assignment
    if (this._workTimers.has(assignmentName)) {
      clearTimeout(this._workTimers.get(assignmentName));
    }

    const timerId = setTimeout(() => {
      //Only submit if not already submitted/graded
      const s = assignment.status.toLowerCase();
      if (s !== 'submitted' && s !== 'pass' && s !== 'fail') {
        this.submitAssignment(assignmentName);
      }
    }, 500);

    this._workTimers.set(assignmentName, timerId);
  }

  
  //submitAssignment(name)
  //Sets status to submitted and, after 500ms, assigns a random grade.
  submitAssignment(assignmentName) {
    const assignment = this._ensureAssignment(assignmentName);

    //Cancel any pending "working" timer, if present
    if (this._workTimers.has(assignmentName)) {
      clearTimeout(this._workTimers.get(assignmentName));
      this._workTimers.delete(assignmentName);
    }

    const current = assignment.status.toLowerCase();
    //If already graded, don't resubmit
    if (current === 'pass' || current === 'fail') {
      return;
    }

    this._setStatusAndNotify(assignment, 'submitted');

    //Clear previous grading timer if any
    if (this._gradingTimers.has(assignmentName)) {
      clearTimeout(this._gradingTimers.get(assignmentName));
      this._gradingTimers.delete(assignmentName);
    }

    const gradingTimerId = setTimeout(() => {
      const randomGrade = Math.floor(Math.random() * 101); //0–100
      assignment.setGrade(randomGrade);
      this._setStatusAndNotify(assignment, assignment.status);
      this._updateOverallGrade();
      this._gradingTimers.delete(assignmentName);
    }, 500);

    this._gradingTimers.set(assignmentName, gradingTimerId);
  }

  //Called when a final reminder is sent to force submission
  applyFinalReminder(assignmentName) {
    const assignment = this._ensureAssignment(assignmentName);
    const current = assignment.status.toLowerCase();

    if (current === 'pass' || current === 'fail') {
      return;
    }

    this._setStatusAndNotify(assignment, 'final reminder');
    this.submitAssignment(assignmentName);
  }

  //Compute average of all graded assignments
  _updateOverallGrade() {
    const gradedAssignments = this.assignmentStatuses.filter((asg) =>
      asg.hasGrade()
    );
    if (gradedAssignments.length === 0) {
      this.overallGrade = null;
      return;
    }
    const total = gradedAssignments.reduce(
      (sum, asg) => sum + asg._grade,
      0
    );
    this.overallGrade = total / gradedAssignments.length;
  }

  getGrade() {
    this._updateOverallGrade();
    return this.overallGrade;
  }
}

//ClassList
class ClassList {
  constructor(observerInstance) {
    this._observer = observerInstance;
    this._roster = []; //array of Student objects
  }

  addStudent(studentObj) {
    this._roster.push(studentObj);
    console.log(`${studentObj.fullName} has been added to the classlist.`);
  }

  removeStudent(studentOrName) {
    const nameToRemove =
      typeof studentOrName === 'string'
        ? studentOrName
        : studentOrName.fullName;

    this._roster = this._roster.filter(
      (stu) => stu.fullName !== nameToRemove
    );
  }

  findStudentByName(fullName) {
    return this._roster.find((stu) => stu.fullName === fullName) || null;
  }

  
  //findOutstandingAssignments(assignmentName?)
  //If name provided: students who haven't submitted/been graded for that assignment
  //If no name: students who have any assignment released/working/final reminder but not yet submitted or graded
  findOutstandingAssignments(assignmentName) {
    const studentNames = [];

    const isOutstandingStatus = (status) => {
      const s = typeof status === 'string' ? status.toLowerCase() : status;
      return s === 'released' ||
             s === 'working' ||
             s === 'final reminder';
    };

    for (const learner of this._roster) {
      if (assignmentName) {
        const asg = learner.assignmentStatuses.find(
          (a) => a.assignmentName === assignmentName
        );
        if (!asg || isOutstandingStatus(asg.status)) {
          studentNames.push(learner.fullName);
        }
      } else {
        const hasOutstanding = learner.assignmentStatuses.some((a) =>
          isOutstandingStatus(a.status)
        );
        if (hasOutstanding) {
          studentNames.push(learner.fullName);
        }
      }
    }

    return studentNames;
  }

  //releaseAssignmentsParallel(assignmentNames)
  //Releases a list of assignments for all students concurrently
  releaseAssignmentsParallel(assignmentNames) {
    const releaseJobs = assignmentNames.map((asgName) => {
      return Promise.all(
        this._roster.map((learner) =>
          Promise.resolve().then(() =>
            learner.updateAssignmentStatus(asgName)
          )
        )
      );
    });

    return Promise.all(releaseJobs);
  }


  //sendReminder(assignmentName)
  //Notifies all students who have not yet completed the assignment
  //Sets status to "final reminder" and forces submission
  sendReminder(assignmentName) {
    for (const learner of this._roster) {
      learner.applyFinalReminder(assignmentName);
    }
  }
}

//Exports
module.exports = {
  Assignment,
  Student,
  Observer,
  ClassList
};
