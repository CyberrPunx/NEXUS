import { createAluno } from '../services/alunos.service.js';
import { AppError } from '../utils/AppError.js';
import { detectImageType } from '../utils/image.js';
import { deleteAvatar, saveAvatar } from '../utils/imageStorage.js';
import { validateAlunoInput } from '../validators/aluno.validator.js';

// POST /api/alunos
// O controller só coordena: valida -> salva imagem (se houver) -> chama o service -> responde.
export async function create(req, res) {
    const fieldErrors = {};

    // 1) Campos de texto
    let data;
    try {
        data = validateAlunoInput(req.body);
    } catch (err) {
        if (err instanceof AppError && err.fields) Object.assign(fieldErrors, err.fields);
        else throw err;
    }

    // 2) Imagem (opcional): confere o conteúdo REAL do arquivo
    let imageType = null;
    if (req.file) {
        imageType = detectImageType(req.file.buffer);
        if (!imageType) fieldErrors.imagem = 'Formato não permitido. Use JPG, PNG ou WebP.';
    }

    // Devolve todos os erros de uma vez (campos + imagem)
    if (Object.keys(fieldErrors).length > 0) {
        throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Há campos com dados inválidos. Confira e tente novamente.',
            fieldErrors,
        );
    }

    // 3) Salva a imagem e cria o aluno. Se a criação falhar, apaga a imagem
    //    para não deixar arquivo "órfão" no disco.
    const imagePath = req.file ? await saveAvatar(req.file.buffer, imageType.ext) : null;

    try {
        const aluno = await createAluno(data, imagePath);
        res.status(201).json({ aluno });
    } catch (err) {
        await deleteAvatar(imagePath);
        throw err;
    }
}