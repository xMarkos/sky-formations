export interface JumpPlanData {
    jumps: Jump[];
}

export interface CreateJumpPlanRequest extends JumpPlanData {
}

export interface UpdateJumpPlanRequest extends JumpPlanData {
}

export interface JumpPlan extends JumpPlanData {
    id: string;
    owner?: string;
}

export interface Jump {
    figures: Figure[];
}

export interface Figure {
    pool: string;
    figure: string;
}
